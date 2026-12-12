import fs from 'node:fs';

// Upload a finished mp4 to YouTube with the resumable endpoint.
// Needs three secrets: YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET, YOUTUBE_REFRESH_TOKEN.
// Get the refresh token once with `node tools/youtube-auth.mjs`.
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const UPLOAD_URL =
  'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status';

async function accessToken() {
  const { YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET, YOUTUBE_REFRESH_TOKEN } = process.env;
  if (!YOUTUBE_CLIENT_ID || !YOUTUBE_CLIENT_SECRET || !YOUTUBE_REFRESH_TOKEN) {
    throw new Error('missing YOUTUBE_CLIENT_ID / YOUTUBE_CLIENT_SECRET / YOUTUBE_REFRESH_TOKEN');
  }
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: YOUTUBE_CLIENT_ID,
      client_secret: YOUTUBE_CLIENT_SECRET,
      refresh_token: YOUTUBE_REFRESH_TOKEN,
      grant_type: 'refresh_token',
    }),
  });
  const body = await res.json();
  if (!res.ok) throw new Error(`token refresh failed: ${JSON.stringify(body)}`);
  return body.access_token;
}

export async function uploadVideo({
  file,
  title,
  description,
  tags = [],
  privacy = 'public',
  dryRun = false,
}) {
  const bytes = fs.readFileSync(file);
  const snippet = { title, description, tags, categoryId: '24' };
  const status = { privacyStatus: privacy, selfDeclaredMadeForKids: false };

  if (dryRun) {
    console.log(`   dry run: would upload ${file} (${bytes.length} bytes)`);
    console.log(`   ${JSON.stringify({ snippet, status }, null, 2)}`);
    return { id: 'dry-run' };
  }

  const token = await accessToken();
  const init = await fetch(UPLOAD_URL, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${token}`,
      'content-type': 'application/json; charset=UTF-8',
      'x-upload-content-length': String(bytes.length),
      'x-upload-content-type': 'video/mp4',
    },
    body: JSON.stringify({ snippet, status }),
  });
  if (!init.ok) throw new Error(`upload start failed: ${await init.text()}`);

  const location = init.headers.get('location');
  if (!location) throw new Error('upload start returned no location');

  const put = await fetch(location, {
    method: 'PUT',
    headers: { 'content-type': 'video/mp4', 'content-length': String(bytes.length) },
    body: bytes,
  });
  const done = await put.json().catch(() => ({}));
  if (!put.ok) throw new Error(`upload failed: ${JSON.stringify(done)}`);
  return done;
}

// Upload a thumbnail, if the story has one. Failure is not fatal.
export async function uploadThumbnail({ videoId, file, dryRun = false }) {
  if (dryRun || !videoId || videoId === 'dry-run') return null;
  const token = await accessToken();
  const bytes = fs.readFileSync(file);
  const res = await fetch(
    `https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId=${videoId}`,
    {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'image/png' },
      body: bytes,
    }
  ).catch((err) => {
    console.warn(`   thumbnail skipped: ${err.message}`);
    return null;
  });
  if (res && !res.ok) console.warn(`   thumbnail skipped: ${await res.text()}`);
  return res;
}
