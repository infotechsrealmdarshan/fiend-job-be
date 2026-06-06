const axios = require('axios');
const cheerio = require('cheerio');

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
    console.log('Total messages:', messages.length);
    messages.each((i, el) => {
      const timeEl = $(el).find('time');
      const datetime = timeEl.attr('datetime');
      const textEl = $(el).find('.tgme_widget_message_text');
      const titleMatch = textEl.text().match(/📍\s*(.+?)(?:\n|🏷️|$)/);
      const loc = titleMatch ? titleMatch[1].trim() : 'No Location';
      console.log(`Msg ${i + 1}: ${loc} | datetime: ${datetime} | parsed: ${new Date(datetime).toString()}`);
    });
  } catch (err) {
    console.error(err);
  }
}

test();
