import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Enable CORS
  app.enableCors();

  // Global validation pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );

  // Swagger setup
  const config = new DocumentBuilder()
    .setTitle('Amazon Jobs App API')
    .setDescription('API for device registration & push notifications')
    .setVersion('1.0')
    .addTag('devices', 'Device registration & FCM token management')
    .addTag('onboarding', 'Onboarding with postcodes')
    .addTag('scraper', 'Telegram job scraper')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api', app, document);

  const port = process.env.PORT ?? 3000;
  await app.listen(port, '0.0.0.0');
  console.log(`🚀 Server running on http://localhost:${port}`);
  console.log(`📡 Local Network Access on http://192.168.29.146:${port}`);
  console.log(`📄 Swagger docs at http://localhost:${port}/api`);
}
bootstrap();
