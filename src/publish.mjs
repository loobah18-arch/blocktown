import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { nextEpisode } from './queue.mjs';
import { uploadVideo } from './upload.mjs';

// Renders the next episode in story/queue/ and uploads it, then records the id
// in story/published.json so tomorrow picks a different one.
const ROOT = path.resolve(import.meta.dirname, '..');
const QUEUE = path.join(ROOT, 'story', 'queue');
const PUBLISHED = path.join(ROOT, 'story', 'published.json');
const dryRun = process.env.DRY_RUN === '1' || process.argv.includes('--dry-run');
const forced = process.argv.find((a) => a && !a.startsWith('-') && a.endsWith('.json'));

const ids = fs.existsSync(QUEUE)
  ? fs.readdirSync(QUEUE).filter((f) => f.endsWith('.json')).sort().map((f) => f.slice(0, -5))
  : [];
const published = fs.existsSync(PUBLISHED) ? JSON.parse(fs.readFileSync(PUBLISHED, 'utf8')) : [];
const pick = forced ? path.basename(forced, '.json') : nextEpisode(ids, published);

if (!pick) {
  console.log('nothing queued — add a story to story/queue/');
  process.exit(0);
}

const storyPath = path.join(QUEUE, `${pick}.json`);
const story = JSON.parse(fs.readFileSync(storyPath, 'utf8'));
const outFile = path.join(ROOT, 'out', `${pick}.mp4`);
console.log(`episode: ${pick}`);
console.log(`title:   ${story.upload?.title || story.title}`);

if (!dryRun || !fs.existsSync(outFile)) {
  await new Promise((resolve, reject) => {
    const p = spawn(process.execPath, ['src/build.mjs', storyPath, '--out', outFile], {
      cwd: ROOT,
      stdio: 'inherit',
    });
    p.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`render exited ${code}`))));
  });
}

const description = [
  story.upload?.description || story.shots.map((s) => s.line).join(' '),
  '',
  '#shorts #roblox #robloxstory',
].join('\n');

const result = await uploadVideo({
  file: outFile,
  title: story.upload?.title || story.title,
  description,
  tags: story.upload?.tags || ['roblox', 'roblox story', 'shorts'],
  privacy: story.upload?.privacy || 'public',
  dryRun,
});

if (!dryRun) {
  if (!published.includes(pick)) published.push(pick);
  fs.writeFileSync(PUBLISHED, JSON.stringify(published, null, 2) + '\n');
  console.log(`uploaded: https://youtube.com/shorts/${result.id}`);
}
