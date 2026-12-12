// One-time helper: turns a Google OAuth client into a refresh token you can
// paste into the repo secrets. Uses the device flow, so it runs on a phone.
//
//   1. Google Cloud console -> create project -> enable "YouTube Data API v3"
//   2. OAuth consent screen -> add your own account as a test user,
//      then publish the app (otherwise the token dies after 7 days)
//   3. Credentials -> OAuth client -> "TVs and Limited Input devices"
//   4. node tools/youtube-auth.mjs <client-id> <client-secret>
import readline from 'node:readline/promises';

const SCOPE = 'https://www.googleapis.com/auth/youtube.upload';
const [clientId, clientSecret] = process.argv.slice(2);
if (!clientId || !clientSecret) {
  console.error('usage: node tools/youtube-auth.mjs <client-id> <client-secret>');
  process.exit(1);
}

const device = await fetch('https://oauth2.googleapis.com/device/code', {
  method: 'POST',
  headers: { 'content-type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({ client_id: clientId, scope: SCOPE }),
}).then((r) => r.json());

if (!device.device_code) {
  console.error('device flow refused:', JSON.stringify(device));
  process.exit(1);
}

console.log(`\n1. Open ${device.verification_url} on the phone\n2. Enter this code: ${device.user_code}\n`);
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
await rl.question('Press enter once you approved it... ');
rl.close();

const deadline = Date.now() + (device.expires_in || 1800) * 1000;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

while (Date.now() < deadline) {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      device_code: device.device_code,
      grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
    }),
  });
  const body = await res.json();
  if (body.refresh_token) {
    console.log('\nRefresh token — add it as the secret YOUTUBE_REFRESH_TOKEN:\n');
    console.log(body.refresh_token);
    process.exit(0);
  }
  if (body.error === 'authorization_pending' || body.error === 'slow_down') {
    await wait((device.interval || 5) * 1000 + 1000);
    continue;
  }
  console.error('failed:', JSON.stringify(body));
  process.exit(1);
}
console.error('timed out waiting for approval');
process.exit(1);
