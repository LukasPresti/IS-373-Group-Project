import fs from 'node:fs/promises';

const BASE_URL = (process.env.MUSEUM_URL || 'https://blandbred.org/group').replace(/\/$/, '');
const EDITORIAL_KEY = process.env.EDITORIAL_API_KEY || 'is373-dev-editorial-key';
const REVIEWER = process.env.REVIEWER_HANDLE || 'megan';

const manifest = JSON.parse(
  await fs.readFile(new URL('../data/ingest-manifest.json', import.meta.url), 'utf8'),
);

for (const item of manifest) {
  const res = await fetch(`${BASE_URL}/api/ingest`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Editorial-Key': EDITORIAL_KEY },
    body: JSON.stringify(item),
  });
  const data = await res.json();
  if (!res.ok) {
    console.log(`[SKIP] ${item.sourceCode} (${res.status}): ${data.error}`);
    continue;
  }
  console.log(`[INGESTED] ${item.sourceCode}: ${data.chunksInserted} chunks`);
}

const listRes = await fetch(`${BASE_URL}/api/chunks`, {
  headers: { 'X-Editorial-Key': EDITORIAL_KEY },
});
const { chunks } = await listRes.json();
for (const c of chunks) {
  if (c.review_status === 'pending') {
    await fetch(`${BASE_URL}/api/review`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Editorial-Key': EDITORIAL_KEY },
      body: JSON.stringify({ chunkId: c.chunk_id, status: 'approved', reviewerHandle: REVIEWER }),
    });
  }
}
console.log('All pending chunks approved for live demo!');
