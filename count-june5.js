const axios = require('axios');
const cheerio = require('cheerio');

function parseJobText(text) {
  try {
    const locationMatch = text.match(/📍\s*(.+?)(?:\n|$)/);
    const fullLocation = locationMatch ? locationMatch[1].trim() : '';
    const postcodeMatch = fullLocation.match(/([A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2})\s*$/i);
    const postcode = postcodeMatch ? postcodeMatch[1].trim().toUpperCase() : '';
    const location = postcode ? fullLocation.replace(postcode, '').trim() : fullLocation;
    const titleMatch = text.match(/🏷️\s*(.+?)(?:\n|$)/);
    const jobTitle = titleMatch ? titleMatch[1].trim() : '';
    const typeMatch = text.match(/💼\s*(.+?)(?:\n|$)/);
    const employmentType = typeMatch ? typeMatch[1].trim() : '';
    const descMatch = text.match(/💬\s*(.+?)(?:\n|$)/);
    const description = descMatch ? descMatch[1].trim() : '';
    const payMatch = text.match(/💰\s*(.+?)(?:\n|$)/);
    const payRate = payMatch ? payMatch[1].trim() : '';
    const dateMatch = text.match(/📅\s*First Day:\s*(.+?)(?:\n|$)/);
    const firstDay = dateMatch ? dateMatch[1].trim() : '';
    const scheduleMatch = text.match(/⏰\s*Schedule:\s*(.+?)(?:\n|$)/);
    const schedule = scheduleMatch ? scheduleMatch[1].trim() : '';
    const hoursMatch = text.match(/🕐\s*Hours\/Week:\s*(.+?)(?:\n|$)/);
    const hoursPerWeek = hoursMatch ? hoursMatch[1].trim() : '';
    const linkMatch = text.match(/(https:\/\/www\.jobsatamazon\.co\.uk\S+)/);
    const jobLink = linkMatch ? linkMatch[1].trim() : '';
    const jobIdMatch = jobLink ? jobLink.match(/jobId=(JOB-UK-\d+)/) : null;
    const jobId = jobIdMatch ? jobIdMatch[1] : '';

    return {
      location,
      postcode,
      jobTitle,
      employmentType,
      description,
      payRate,
      firstDay,
      schedule,
      hoursPerWeek,
      jobLink,
      jobId,
    };
  } catch {
    return null;
  }
}

async function test() {
  const telegramUrl = 'https://t.me/s/amazonukjobsalert';
  try {
    const { data: html } = await axios.get(telegramUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/115.0.0.0 Safari/537.36'
      },
      httpsAgent: new require('https').Agent({ family: 4 })
    });
    const $ = cheerio.load(html);
    const messages = $('.tgme_widget_message');

    let utcJune5Count = 0;
    let istJune5Count = 0;

    const utcJobsList = [];
    const istJobsList = [];

    messages.each((i, el) => {
      const msgTextEl = $(el).find('.tgme_widget_message_text');
      if (msgTextEl.length === 0) return;

      const element = msgTextEl.clone();
      element.find('br').replaceWith('\n');
      const text = element.text();
      const parsed = parseJobText(text);
      if (parsed) {
        const timeEl = $(el).find('time');
        const datetimeAttr = timeEl.attr('datetime');
        const postedAt = datetimeAttr ? new Date(datetimeAttr) : new Date();

        // 1. UTC matching
        const isSameDayUTC =
          postedAt.getUTCDate() === 5 &&
          postedAt.getUTCMonth() === 5 && // 5 is June
          postedAt.getUTCFullYear() === 2026;

        if (isSameDayUTC) {
          utcJune5Count++;
          utcJobsList.push({ index: i + 1, location: parsed.location, postcode: parsed.postcode, time: datetimeAttr });
        }

        // 2. IST (GMT+5:30) matching
        const offset = 5.5 * 60 * 60 * 1000;
        const postedAtIST = new Date(postedAt.getTime() + offset);
        const isSameDayIST =
          postedAtIST.getUTCDate() === 5 &&
          postedAtIST.getUTCMonth() === 5 &&
          postedAtIST.getUTCFullYear() === 2026;

        if (isSameDayIST) {
          istJune5Count++;
          istJobsList.push({ index: i + 1, location: parsed.location, postcode: parsed.postcode, time: new Date(postedAt.getTime() + offset).toISOString() });
        }
      }
    });

    console.log('=== COUNT RESULTS ===');
    console.log('UTC June 5 count (strict UTC date matching):', utcJune5Count);
    console.log('IST June 5 count (+5:30 offset matching):', istJune5Count);
    console.log('\n=== STRICT UTC MATCHED JOBS ===');
    console.log(utcJobsList);
    console.log('\n=== IST MATCHED JOBS ===');
    console.log(istJobsList);

  } catch (err) {
    console.error(err);
  }
}

test();
