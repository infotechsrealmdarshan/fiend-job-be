const axios = require('axios');
const https = require('https');

async function test() {
  const telegramUrl = 'https://t.me/s/amazonukjobsalert';
  console.log('Fetching URL forcing IPv4...');
  try {
    const { data: html } = await axios.get(telegramUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/115.0.0.0 Safari/537.36'
      },
      httpsAgent: new https.Agent({ family: 4 }) // Force IPv4
    });
    console.log('Success! HTML length:', html.length);
  } catch (err) {
    console.error('Failed:', err.message);
  }
}

test();
