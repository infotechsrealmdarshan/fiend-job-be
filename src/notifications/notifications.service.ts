import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import * as admin from 'firebase-admin';
import * as fs from 'fs';
import * as path from 'path';
import { Onboarding, OnboardingDocument } from '../onboarding/onboarding.schema';
import { Device, DeviceDocument } from '../device/device.schema';

/** Error codes that indicate the token is permanently invalid and should be deactivated. */
const INVALID_TOKEN_ERROR_CODES = [
  'messaging/invalid-registration-token',
  'messaging/registration-token-not-registered',
];

/** Error codes that indicate a credential / project mismatch (diagnostic-only, tokens may still be valid). */
const MISMATCH_ERROR_CODES = [
  'messaging/mismatched-credential',
];

@Injectable()
export class NotificationsService implements OnModuleInit {
  private readonly logger = new Logger(NotificationsService.name);
  private isFirebaseInitialized = false;
  private serviceAccountInfo: { projectId?: string; clientEmail?: string } = {};

  constructor(
    @InjectModel(Onboarding.name) private onboardingModel: Model<OnboardingDocument>,
    @InjectModel(Device.name) private deviceModel: Model<DeviceDocument>,
  ) {}

  onModuleInit() {
    this.initializeFirebase();
  }

  // ---------------------------------------------------------------------------
  // Task 1: Firebase Admin SDK initialization audit
  // ---------------------------------------------------------------------------
  private initializeFirebase() {
    try {
      const envPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH;
      const rootPath = './firebase-service-account.json';
      let serviceAccount: any = null;
      let resolvedPath = '';

      if (envPath && fs.existsSync(path.resolve(envPath))) {
        resolvedPath = path.resolve(envPath);
        serviceAccount = JSON.parse(fs.readFileSync(resolvedPath, 'utf8'));
        this.logger.log(`Loading Firebase service account from env path: ${envPath}`);
      } else if (fs.existsSync(path.resolve(rootPath))) {
        resolvedPath = path.resolve(rootPath);
        serviceAccount = JSON.parse(fs.readFileSync(resolvedPath, 'utf8'));
        this.logger.log(`Loading Firebase service account from fallback root path: ${rootPath}`);
        if (envPath) {
          this.logger.warn(
            `FIREBASE_SERVICE_ACCOUNT_PATH="${envPath}" does not exist — fell back to "${rootPath}"`,
          );
        }
      }

      if (serviceAccount) {
        // Store for diagnostics
        this.serviceAccountInfo = {
          projectId: serviceAccount.project_id,
          clientEmail: serviceAccount.client_email,
        };

        admin.initializeApp({
          credential: admin.credential.cert(serviceAccount),
        });
        this.isFirebaseInitialized = true;

        // ── Startup diagnostic logs ──
        const app = admin.app();
        this.logger.log('═══════════════════════════════════════════════════');
        this.logger.log('  Firebase Admin SDK initialized successfully');
        this.logger.log(`  project_id   : ${serviceAccount.project_id}`);
        this.logger.log(`  client_email : ${serviceAccount.client_email}`);
        this.logger.log(`  app name     : ${app.name}`);
        this.logger.log(`  resolved path: ${resolvedPath}`);
        this.logger.log('═══════════════════════════════════════════════════');

        // Verify project ID matches expected value
        if (serviceAccount.project_id !== 'field-job-app') {
          this.logger.error(
            `CRITICAL: service account project_id "${serviceAccount.project_id}" ` +
            `does NOT match expected "field-job-app". This WILL cause SenderId mismatch errors!`,
          );
        }

        // Run full config verification at startup
        this.verifyFirebaseConfiguration();
      } else {
        this.logger.warn('Firebase service account credentials not found. Push notifications will be skipped.');
      }
    } catch (error: any) {
      this.logger.error(`Failed to initialize Firebase Admin SDK: ${error.message}`);
    }
  }

  // ---------------------------------------------------------------------------
  // Task 6: Debug service method — verifyFirebaseConfiguration()
  // ---------------------------------------------------------------------------
  async verifyFirebaseConfiguration(): Promise<{
    initialized: boolean;
    projectId: string | undefined;
    clientEmail: string | undefined;
    appName: string | undefined;
    appOptions: Record<string, any>;
  }> {
    const result = {
      initialized: this.isFirebaseInitialized,
      projectId: this.serviceAccountInfo.projectId,
      clientEmail: this.serviceAccountInfo.clientEmail,
      appName: undefined as string | undefined,
      appOptions: {} as Record<string, any>,
    };

    if (this.isFirebaseInitialized) {
      try {
        const app = admin.app();
        result.appName = app.name;
        result.appOptions = {
          projectId: app.options.projectId,
          serviceAccountId: app.options.serviceAccountId,
        };
      } catch (err: any) {
        this.logger.error(`Error reading Firebase app config: ${err.message}`);
      }
    }

    this.logger.log('─── Firebase Configuration Verification ───');
    this.logger.log(`  Initialized  : ${result.initialized}`);
    this.logger.log(`  Project ID   : ${result.projectId ?? 'N/A'}`);
    this.logger.log(`  Client Email : ${result.clientEmail ?? 'N/A'}`);
    this.logger.log(`  App Name     : ${result.appName ?? 'N/A'}`);
    this.logger.log(`  App Options  : ${JSON.stringify(result.appOptions)}`);
    this.logger.log('────────────────────────────────────────────');

    return result;
  }

  // ---------------------------------------------------------------------------
  // Task 7: Detect token type (FCM native vs Expo vs device ID vs mock)
  // ---------------------------------------------------------------------------
  private detectTokenType(token: string): string {
    if (!token || token.trim().length === 0) {
      return 'empty';
    }

    // Expo push tokens have a distinctive format
    if (token.startsWith('ExponentPushToken[') || token.startsWith('ExpoPushToken[')) {
      return 'expo_push';
    }

    // Mock/error tokens from client fallback paths
    if (
      token.includes('mock-fcm-token') ||
      token.includes('error-token') ||
      token === 'permission-denied-fcm-token'
    ) {
      return 'mock_invalid';
    }

    // Device IDs are typically short (< 50 chars) and may contain only hex or alphanumeric
    // FCM tokens are typically 150–180 chars, base64-like with colons
    if (token.length < 100) {
      // Check if it looks like an Android device ID (hex, 16 chars) or a generated fallback
      if (/^[0-9a-f]{16}$/i.test(token) || token.startsWith('device-')) {
        return 'device_id';
      }
      return 'too_short';
    }

    // Standard FCM tokens are long base64-like strings, often containing ':'
    if (token.length >= 100) {
      return 'fcm_native';
    }

    return 'unknown';
  }

  // ---------------------------------------------------------------------------
  // Task 5: Validate token before sending
  // ---------------------------------------------------------------------------
  private validateToken(token: string): { valid: boolean; reason?: string } {
    if (!token || token.trim().length === 0) {
      return { valid: false, reason: 'Token is empty or whitespace' };
    }

    const tokenType = this.detectTokenType(token);

    if (tokenType === 'expo_push') {
      return {
        valid: false,
        reason: 'Expo push token detected — cannot be sent via Firebase Admin SDK. Use getDevicePushTokenAsync() instead of getExpoPushTokenAsync().',
      };
    }

    if (tokenType === 'mock_invalid') {
      return {
        valid: false,
        reason: `Mock/error token detected: "${token.substring(0, 30)}". This is a client-side fallback, not a real FCM token.`,
      };
    }

    if (tokenType === 'device_id') {
      return {
        valid: false,
        reason: `Device ID stored as FCM token: "${token.substring(0, 30)}". Device IDs cannot receive push notifications.`,
      };
    }

    if (token.length < 100) {
      return {
        valid: false,
        reason: `Token too short (${token.length} chars). Valid FCM tokens are typically 150-180 characters.`,
      };
    }

    return { valid: true };
  }

  // ---------------------------------------------------------------------------
  // Task 2: Test notification endpoint support
  // ---------------------------------------------------------------------------
  async sendTestNotification(token: string): Promise<{
    success: boolean;
    messageId?: string;
    error?: { code: string; message: string; details?: string };
    tokenInfo: { type: string; length: number; prefix: string };
    firebaseConfig: Awaited<ReturnType<typeof this.verifyFirebaseConfiguration>>;
    validation: { valid: boolean; reason?: string };
  }> {
    const tokenType = this.detectTokenType(token);
    const tokenInfo = {
      type: tokenType,
      length: token?.length ?? 0,
      prefix: token ? token.substring(0, 20) + '...' : 'N/A',
    };

    const firebaseConfig = await this.verifyFirebaseConfiguration();
    const validation = this.validateToken(token);

    this.logger.log(`[TEST] Token info: type=${tokenType}, length=${token?.length}, prefix="${token?.substring(0, 20)}"`);

    if (!validation.valid) {
      this.logger.warn(`[TEST] Token validation failed: ${validation.reason}`);
      return {
        success: false,
        error: { code: 'validation/invalid-token', message: validation.reason! },
        tokenInfo,
        firebaseConfig,
        validation,
      };
    }

    if (!this.isFirebaseInitialized) {
      return {
        success: false,
        error: { code: 'firebase/not-initialized', message: 'Firebase Admin SDK is not initialized' },
        tokenInfo,
        firebaseConfig,
        validation,
      };
    }

    try {
      const messageId = await admin.messaging().send({
        token,
        notification: {
          title: '🔔 FCM Test Notification',
          body: 'This is a diagnostic test from the backend. If you see this, FCM is working!',
        },
        data: {
          test: 'true',
          timestamp: new Date().toISOString(),
        },
      });

      this.logger.log(`[TEST] ✅ Test notification sent successfully. Message ID: ${messageId}`);

      return {
        success: true,
        messageId,
        tokenInfo,
        firebaseConfig,
        validation,
      };
    } catch (error: any) {
      const errorCode = error.code || error.errorInfo?.code || 'unknown';
      const errorMessage = error.message || 'Unknown error';

      this.logger.error(`[TEST] ❌ Failed to send test notification`);
      this.logger.error(`[TEST]   Error code   : ${errorCode}`);
      this.logger.error(`[TEST]   Error message: ${errorMessage}`);

      // Check if token should be deactivated
      if (INVALID_TOKEN_ERROR_CODES.includes(errorCode)) {
        this.logger.warn(`[TEST] Token is permanently invalid (${errorCode}). Should be removed from database.`);
      }
      if (MISMATCH_ERROR_CODES.includes(errorCode)) {
        this.logger.error(
          `[TEST] SENDER ID MISMATCH detected! This means the FCM token was generated ` +
          `with a different Firebase project than the one this backend is using. ` +
          `Check that the Android app's google-services.json matches project "${this.serviceAccountInfo.projectId}".`,
        );
      }

      return {
        success: false,
        error: {
          code: errorCode,
          message: errorMessage,
          details: error.errorInfo ? JSON.stringify(error.errorInfo) : undefined,
        },
        tokenInfo,
        firebaseConfig,
        validation,
      };
    }
  }

  // ---------------------------------------------------------------------------
  // Existing business logic — sendNotificationsForJob
  // Enhanced with Tasks 3, 4, 5
  // ---------------------------------------------------------------------------
  async sendNotificationsForJob(job: any) {
    if (!this.isFirebaseInitialized) {
      this.logger.warn('Firebase not initialized. Skipping push notification.');
      return;
    }

    try {
      const postcode = job.postcode ? job.postcode.trim().toUpperCase() : '';
      const fullLocation = job.location || '';
      const city = fullLocation.split(',')[0].trim();

      const matchConditions: any[] = [];
      if (postcode) {
        matchConditions.push({ 'locations.postcode': postcode });
      }
      if (city && !city.toLowerCase().includes('unknown')) {
        matchConditions.push({ 'locations.city': city });
      }

      if (matchConditions.length === 0) {
        return;
      }

      // 1. Find all onboarding users matching either postcode or city
      const onboardings = await this.onboardingModel.find({
        $or: matchConditions
      }).exec();

      const deviceIds = Array.from(new Set(onboardings.map((o) => o.deviceId)));
      if (deviceIds.length === 0) {
        return;
      }

      // 2. Fetch FCM tokens for those device IDs (only active devices)
      const devices = await this.deviceModel.find({
        deviceId: { $in: deviceIds },
        isActive: { $ne: false }, // include docs where isActive is true or not set
      }).exec();

      const allTokens = devices.map((d) => d.fcmToken).filter(Boolean);

      // Task 5: Validate all tokens before sending
      const validTokens: string[] = [];
      const invalidTokenDevices: { token: string; reason: string }[] = [];

      for (const token of allTokens) {
        const validation = this.validateToken(token);
        const tokenType = this.detectTokenType(token);

        // Task 3: Log token info
        this.logger.log(
          `[TOKEN] length=${token.length}, prefix="${token.substring(0, 20)}", type=${tokenType}`,
        );

        if (validation.valid) {
          validTokens.push(token);
        } else {
          this.logger.warn(
            `[VALIDATION] Skipping invalid token: ${validation.reason}`,
          );
          invalidTokenDevices.push({ token, reason: validation.reason! });
        }
      }

      // Deactivate devices with invalid tokens
      if (invalidTokenDevices.length > 0) {
        this.logger.warn(
          `[CLEANUP] ${invalidTokenDevices.length} invalid tokens detected pre-send. Deactivating...`,
        );
        for (const { token, reason } of invalidTokenDevices) {
          await this.deactivateDeviceByToken(token, reason);
        }
      }

      if (validTokens.length === 0) {
        this.logger.log(
          `No valid FCM tokens found for ${deviceIds.length} matching devices ` +
          `(${allTokens.length} total tokens, ${invalidTokenDevices.length} invalid).`,
        );
        return;
      }

      this.logger.log(
        `Sending push notifications to ${validTokens.length} devices ` +
        `(${invalidTokenDevices.length} skipped) matching postcode "${postcode}" or city "${city}"`,
      );

      // 3. Build payload
      const payload = {
        notification: {
          title: 'New Amazon Job Posted! 🚀',
          body: `${job.jobTitle || 'Warehouse Operative'} at ${job.location || ''} - ${job.payRate || ''}`,
        },
        data: {
          jobId: job.jobId || '',
          telegramPostId: job.telegramPostId || '',
        },
      };

      // 4. Send multicast in batches of 500 (Firebase maximum limit)
      for (let i = 0; i < validTokens.length; i += 500) {
        const batchTokens = validTokens.slice(i, i + 500);
        const response = await admin.messaging().sendEachForMulticast({
          tokens: batchTokens,
          ...payload,
        });

        this.logger.log(
          `Notification Batch Result: ${response.successCount} sent successfully, ${response.failureCount} failed.`
        );

        // Task 3 & 4: Process individual responses
        for (let idx = 0; idx < response.responses.length; idx++) {
          const res = response.responses[idx];
          const token = batchTokens[idx];

          if (!res.success) {
            const errorCode = res.error?.code || 'unknown';
            const errorMessage = res.error?.message || 'Unknown error';

            // Task 3: Enhanced error logging
            this.logger.error(
              `[SEND FAILED] token_prefix="${token.substring(0, 20)}", ` +
              `token_length=${token.length}, ` +
              `error_code="${errorCode}", ` +
              `error_message="${errorMessage}"`,
            );

            // Task 4: Auto-cleanup invalid tokens
            if (INVALID_TOKEN_ERROR_CODES.includes(errorCode)) {
              this.logger.warn(
                `[CLEANUP] Token permanently invalid (${errorCode}). Deactivating device.`,
              );
              await this.deactivateDeviceByToken(token, `Firebase error: ${errorCode}`);
            }

            // Log diagnostic for SenderId mismatch
            if (MISMATCH_ERROR_CODES.includes(errorCode)) {
              this.logger.error(
                `[MISMATCH] SenderId mismatch for token prefix="${token.substring(0, 20)}". ` +
                `This token was generated with a different Firebase project. ` +
                `Backend project: "${this.serviceAccountInfo.projectId}". ` +
                `The Android app may have an outdated google-services.json or the token is stale.`,
              );
            }
          }
        }
      }
    } catch (error: any) {
      this.logger.error(`Error sending push notifications: ${error.message}`);
    }
  }

  // ---------------------------------------------------------------------------
  // Task 4: Deactivate device with invalid token
  // ---------------------------------------------------------------------------
  private async deactivateDeviceByToken(fcmToken: string, reason: string): Promise<void> {
    try {
      const result = await this.deviceModel.updateOne(
        { fcmToken },
        { $set: { isActive: false, tokenType: `invalid: ${reason}` } },
      );

      if (result.modifiedCount > 0) {
        this.logger.log(
          `[CLEANUP] Deactivated device with token prefix="${fcmToken.substring(0, 20)}". Reason: ${reason}`,
        );
      } else {
        this.logger.log(
          `[CLEANUP] No device found with token prefix="${fcmToken.substring(0, 20)}" to deactivate.`,
        );
      }
    } catch (error: any) {
      this.logger.error(`[CLEANUP] Failed to deactivate device: ${error.message}`);
    }
  }
}
