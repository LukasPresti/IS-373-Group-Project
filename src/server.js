import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ContentStorage, PERMITTED_DOMAINS, RELEASE_VERSION } from './db/storage.js';
import { EMBEDDING_DIMS, EMBEDDING_MODEL } from './db/embedder.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PGVECTOR_README_PATH = path.resolve(__dirname, '../data/sources/pgvector-readme.md');

export async function ensureSeeded(storage) {
  await storage.initSchema();
  const existing = await storage.query(`SELECT id FROM sources WHERE source_code = 'SRC-01'`);
  if (existing.rows.length === 0) {
    const md = await fs.readFile(PGVECTOR_README_PATH, 'utf8');
    const res = await storage.ingestDocument({
      sourceCode: 'SRC-01',
      sourceUrl: 'https://github.com/pgvector/pgvector#readme',
      title: 'pgvector: Open-Source Vector Similarity Search for Postgres',
      author: 'Andrew Kane & pgvector contributors',
      license: 'PostgreSQL License',
      sourceCheckedOn: '2026-12-08',
      submittedBy: 'tairij',
      markdownText: md,
    });
    // Separation-of-duty approval: submitted by 'tairij' (US-1), reviewed & approved by 'lukaspresti' / 'megan'
    await storage.approveSourceWithEditorialGate(res.sourceId, { reviewerHandle: 'megan' });
  }
}

function sendJson(res, status, payload) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

async function readJsonBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw.trim()) return {};
  try {
    return JSON.parse(raw);
  } catch {
    const err = new Error('Invalid input: malformed JSON request body.');
    err.statusCode = 400;
    throw err;
  }
}

function hasEditorialPermission(req, expectedKey) {
  if (!expectedKey) return false;
  const provided = String(req.headers['x-editorial-key'] || '');
  const a = Buffer.from(provided);
  const b = Buffer.from(String(expectedKey));
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

const INDEX_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>IS-373 Group Content System v${RELEASE_VERSION} — Checked Release</title>
  <style>
    :root {
      --bg: #0f172a;
      --panel: #1e293b;
      --border: #334155;
      --text: #f8fafc;
      --muted: #94a3b8;
      --accent: #38bdf8;
      --ok: #22c55e;
      --warn: #f59e0b;
      --danger: #ef4444;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: system-ui, -apple-system, sans-serif;
      background: var(--bg);
      color: var(--text);
      line-height: 1.5;
    }
    header {
      padding: 1rem 1.25rem;
      border-bottom: 1px solid var(--border);
      background: #0b1120;
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 0.75rem;
    }
    header h1 { margin: 0; font-size: 1.12rem; }
    .badge {
      display: inline-block;
      padding: 0.2rem 0.55rem;
      border-radius: 999px;
      font-size: 0.78rem;
      font-weight: 600;
      background: #1d4ed8;
      color: #fff;
    }
    .badge.approved { background: #15803d; }
    .badge.pending { background: #b45309; }
    .badge.flagged { background: #b91c1c; }
    .auth-strip {
      background: #172554;
      border-bottom: 1px solid var(--border);
      padding: 0.6rem 1.25rem;
      display: flex;
      flex-wrap: wrap;
      gap: 0.75rem;
      align-items: center;
      font-size: 0.85rem;
    }
    .auth-strip input {
      width: auto;
      min-width: 170px;
      margin: 0;
      padding: 0.35rem 0.6rem;
    }
    main {
      max-width: 1280px;
      margin: 0 auto;
      padding: 1rem;
      display: grid;
      grid-template-columns: 1.15fr 0.85fr;
      gap: 1rem;
    }
    @media (max-width: 768px) {
      main { grid-template-columns: 1fr; padding: 0.75rem; }
    }
    .card {
      background: var(--panel);
      border: 1px solid var(--border);
      border-radius: 0.6rem;
      padding: 1rem;
      margin-bottom: 1rem;
    }
    .card h2 { margin-top: 0; font-size: 1rem; }
    label { display: block; font-size: 0.84rem; color: var(--muted); margin-bottom: 0.3rem; }
    input, select, textarea, button {
      font: inherit;
      border-radius: 0.4rem;
    }
    input, select, textarea {
      width: 100%;
      padding: 0.55rem 0.7rem;
      border: 1px solid var(--border);
      background: #0f172a;
      color: var(--text);
      margin-bottom: 0.65rem;
    }
    button {
      min-height: 44px;
      padding: 0.5rem 0.9rem;
      border: 1px solid transparent;
      background: var(--accent);
      color: #0f172a;
      font-weight: 700;
      cursor: pointer;
    }
    button.secondary {
      background: transparent;
      border-color: var(--border);
      color: var(--text);
    }
    button.citation-btn {
      min-height: 34px;
      padding: 0.2rem 0.55rem;
      font-size: 0.82rem;
      background: #0284c7;
      color: #fff;
      margin: 0.15rem 0.25rem 0.15rem 0;
    }
    button:focus-visible, a:focus-visible, input:focus-visible, select:focus-visible, textarea:focus-visible {
      outline: 3px solid #facc15;
      outline-offset: 2px;
    }
    pre {
      background: #0b1120;
      padding: 0.75rem;
      border-radius: 0.4rem;
      overflow-x: auto;
      white-space: pre-wrap;
      word-break: break-word;
      font-size: 0.83rem;
      border: 1px solid var(--border);
    }
    .audit-bar {
      display: flex;
      flex-wrap: wrap;
      gap: 0.6rem;
      font-size: 0.83rem;
      color: var(--muted);
    }
    .chunk-row {
      border-top: 1px solid var(--border);
      padding: 0.6rem 0;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 0.5rem;
      flex-wrap: wrap;
    }
    .alert-warn {
      padding: 0.75rem;
      border-radius: 0.4rem;
      background: rgba(239, 68, 68, 0.15);
      border: 1px solid var(--danger);
    }
  </style>
</head>
<body>
  <header>
    <div>
      <h1>IS-373 Group Content System — PostgreSQL + pgvector Provenance & Review</h1>
      <div id="auditSummary" class="audit-bar">Loading release v${RELEASE_VERSION} audit...</div>
    </div>
    <span class="badge">Checked Release v${RELEASE_VERSION}</span>
  </header>

  <div class="auth-strip" role="region" aria-label="Role and Permission Controls">
    <span><strong>Access Role:</strong> <span id="roleStatus">Public Visitor (Read-Only: Approved Chunks Only)</span></span>
    <label for="apiKeyInput" style="margin:0; color:#cbd5e1;">X-Editorial-Key:</label>
    <input id="apiKeyInput" type="password" placeholder="Leave blank for Visitor" />
    <label for="reviewerHandleInput" style="margin:0; color:#cbd5e1;">Reviewer Handle:</label>
    <input id="reviewerHandleInput" type="text" value="megan" aria-label="Reviewer GitHub Handle" />
    <button type="button" class="secondary" style="min-height:36px; padding:0.3rem 0.7rem;" id="applyAuthBtn">Apply Role / Refresh Queue</button>
  </div>

  <main>
    <section aria-label="Retrieval and Briefing Synthesis">
      <div class="card">
        <h2>1. Query Approved Sources (Public Visitor + Editor Access)</h2>
        <form id="searchForm">
          <label for="queryInput">Educator / Learner Question</label>
          <input id="queryInput" type="text" value="Why does adding a WHERE filter return too few results from an approximate index?" required />
          <label for="modeSelect">Retrieval Engine (Compare Chosen vs. Alternative)</label>
          <select id="modeSelect">
            <option value="both">Compare Both: pgvector Cosine (<=>) vs. Postgres Keyword FTS (tsvector)</option>
            <option value="vector">Chosen: pgvector Semantic Cosine Similarity (Approved Only)</option>
            <option value="keyword">Alternative: PostgreSQL Full-Text Keyword Search (tsvector)</option>
          </select>
          <div style="display:flex; gap:0.5rem; flex-wrap:wrap;">
            <button type="submit">Run Trace & Generate Cited Brief</button>
            <button type="button" class="secondary" id="outOfScopeBtn">Test Out-of-Scope Query (US-4)</button>
          </div>
        </form>
        <div id="resultsArea" style="margin-top:1rem;"></div>
      </div>

      <div class="card">
        <h2>2. US-1 Permitted Source Ingestion (Requires X-Editorial-Key Permission)</h2>
        <form id="ingestForm">
          <label for="urlInput">Permitted Source URL (github.com, www.postgresql.org, docs.python.org, arxiv.org)</label>
          <input id="urlInput" type="url" value="https://www.postgresql.org/docs/current/indexes-partial.html" required />
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.5rem;">
            <div>
              <label for="codeInput">Source Code</label>
              <input id="codeInput" type="text" value="SRC-02" required />
            </div>
            <div>
              <label for="handleInput">Contributor Handle (No Email/PII)</label>
              <input id="handleInput" type="text" value="lukaspresti" required />
            </div>
          </div>
          <label for="titleInput">Title & Verified License</label>
          <input id="titleInput" type="text" value="PostgreSQL Partial Indexes (PostgreSQL License)" required />
          <label for="mdInput">Permitted Markdown / Excerpt</label>
          <textarea id="mdInput" rows="3">## Partial Indexes\nA partial index is built over a subset of a table defined by a WHERE predicate, keeping index size small and speeding filtered queries.</textarea>
          <button type="submit">Validate & Ingest into PostgreSQL + pgvector</button>
        </form>
        <div id="ingestMsg" style="margin-top:0.6rem; font-size:0.88rem;"></div>
      </div>
    </section>

    <aside aria-label="Split-Pane Citation Inspector and Editorial Queue">
      <div class="card" id="inspectorCard" tabindex="-1">
        <h2>3. Split-Pane Source Passage Inspector (Press Esc to clear)</h2>
        <div id="inspectorBody" style="color:var(--muted); font-size:0.9rem;">
          Click or press <strong>Enter</strong> on any inline citation (e.g., <code>[SRC-01 §Filtering]</code>) to trace the claim back to its exact stored PostgreSQL chunk, SHA-256 hash, contributor/reviewer audit trail, and original URL.
        </div>
      </div>

      <div class="card">
        <h2>4. Stored Chunks & Separation-of-Duty Review Queue</h2>
        <div id="reviewMsg" style="font-size:0.84rem; margin-bottom:0.4rem;"></div>
        <div id="chunksList" style="max-height:420px; overflow-y:auto;"></div>
      </div>
    </aside>
  </main>

  <script>
    let cachedChunks = new Map();
    let lastTriggerBtn = null;

    function authHeaders() {
      const key = document.getElementById('apiKeyInput').value.trim();
      const headers = { 'Content-Type': 'application/json' };
      if (key) headers['X-Editorial-Key'] = key;
      return headers;
    }

    function escapeHtml(str) {
      return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    }

    async function loadAuditAndChunks() {
      const [auditRes, chunksRes] = await Promise.all([
        fetch('/api/audit').then(r => r.json()),
        fetch('/api/chunks', { headers: authHeaders() }).then(r => r.json())
      ]);

      document.getElementById('roleStatus').textContent = chunksRes.editorAccess
        ? 'Authorized Contributor/Reviewer (Full Queue Visible)'
        : 'Public Visitor (Read-Only: Approved Chunks Only)';

      document.getElementById('auditSummary').innerHTML =
        '<span>Version: <strong>v' + escapeHtml(auditRes.version) + '</strong></span> · ' +
        '<span>Backend: <strong>' + escapeHtml(auditRes.backend) + '</strong></span> · ' +
        '<span>Chunks: <strong>' + auditRes.total_chunks + '</strong></span> · ' +
        '<span>Provenance: <strong>' + auditRes.provenance_completeness_pct + '%</strong></span> · ' +
        '<span>Vector Dims: <strong>' + auditRes.min_dims + '</strong></span>';

      cachedChunks.clear();
      const listEl = document.getElementById('chunksList');
      listEl.innerHTML = chunksRes.chunks.map(c => {
        cachedChunks.set(Number(c.chunk_id), c);
        return '<div class="chunk-row">' +
          '<div>' +
            '<strong>[' + escapeHtml(c.source_code) + ' §' + escapeHtml(c.section_title) + ']</strong> ' +
            '<span class="badge ' + escapeHtml(c.review_status) + '">' + escapeHtml(c.review_status) + '</span>' +
            '<div style="font-size:0.78rem; color:var(--muted);">chunk_id=' + c.chunk_id +
              ' · by <code>' + escapeHtml(c.submitted_by) + '</code>' +
              (c.reviewed_by ? (' · reviewed by <code>' + escapeHtml(c.reviewed_by) + '</code>') : '') +
            '</div>' +
          '</div>' +
          '<div style="display:flex; gap:0.35rem;">' +
            '<button type="button" class="citation-btn" onclick="inspectChunk(' + c.chunk_id + ', this)">Inspect</button>' +
            '<button type="button" class="secondary" style="min-height:34px; padding:0.2rem 0.5rem; font-size:0.78rem;" onclick="setStatus(' + c.chunk_id + ', \\'approved\\')">Approve</button>' +
            '<button type="button" class="secondary" style="min-height:34px; padding:0.2rem 0.5rem; font-size:0.78rem;" onclick="setStatus(' + c.chunk_id + ', \\'flagged\\')">Flag</button>' +
          '</div>' +
        '</div>';
      }).join('');
    }

    window.inspectChunk = async function(chunkId, btnEl) {
      lastTriggerBtn = btnEl || null;
      let c = cachedChunks.get(Number(chunkId));
      if (!c) {
        const resp = await fetch('/api/chunks/' + Number(chunkId), { headers: authHeaders() });
        if (resp.ok) {
          const data = await resp.json();
          c = data.chunk;
        }
      }
      if (!c) return;
      const deepLink = c.source_url.split('#')[0] + c.section_anchor;
      document.getElementById('inspectorBody').innerHTML =
        '<div style="margin-bottom:0.5rem;">' +
          '<strong>[' + escapeHtml(c.source_code) + ' §' + escapeHtml(c.section_title) + ']</strong> ' +
          '<span class="badge ' + escapeHtml(c.review_status) + '">' + escapeHtml(c.review_status) + '</span> ' +
          '<a href="' + escapeHtml(deepLink) + '" target="_blank" rel="noopener" style="color:var(--accent); font-size:0.84rem; margin-left:0.4rem;">Open Original Passage ↗</a>' +
        '</div>' +
        '<div style="font-size:0.82rem; color:var(--muted); margin-bottom:0.5rem;">' +
          'DB Provenance: <code>sources.id=' + c.source_id + ' -> source_chunks.id=' + c.chunk_id + '</code> · Checked: <code>' + escapeHtml(String(c.source_checked_on || '').slice(0, 10)) + '</code><br/>' +
          'SHA-256: <code>' + escapeHtml((c.content_sha256 || '').slice(0, 16)) + '...</code> · License: <strong>' + escapeHtml(c.license) + '</strong><br/>' +
          'Submitted by: <code>' + escapeHtml(c.submitted_by) + '</code> · Reviewed by: <code>' + escapeHtml(c.reviewed_by || 'unreviewed') + '</code><br/>' +
          'Original Source Link: <a href="' + escapeHtml(deepLink) + '" target="_blank" rel="noopener" style="color:var(--accent);">' + escapeHtml(deepLink) + '</a>' +
        '</div>' +
        '<pre>' + escapeHtml(c.content) + '</pre>';
      document.getElementById('inspectorCard').focus();
    };

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        document.getElementById('inspectorBody').textContent = 'Inspector closed via Esc. Select any citation to trace its stored source chunk.';
        if (lastTriggerBtn) lastTriggerBtn.focus();
      }
    });

    window.setStatus = async function(chunkId, status) {
      const msgEl = document.getElementById('reviewMsg');
      const reviewerHandle = document.getElementById('reviewerHandleInput').value.trim();
      const resp = await fetch('/api/review', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ chunkId, status, reviewerHandle })
      });
      const data = await resp.json();
      if (!resp.ok) {
        msgEl.innerHTML = '<span style="color:var(--danger);">HTTP ' + resp.status + ': ' + escapeHtml(data.error) + '</span>';
      } else {
        msgEl.innerHTML = '<span style="color:var(--ok);">Chunk ' + chunkId + ' marked ' + escapeHtml(status) + ' by ' + escapeHtml(reviewerHandle) + '.</span>';
        await loadAuditAndChunks();
      }
    };

    function renderHitBlock(title, res) {
      if (res.insufficientEvidence) {
        return '<div class="alert-warn" style="margin-bottom:0.75rem;">' +
          '<strong>' + escapeHtml(title) + ':</strong> Insufficient permitted source evidence found in approved PostgreSQL chunks (max score: ' + (res.rawCandidateTopScore ?? res.topScore ?? 0) + '). Refusing to fabricate an ungrounded claim.' +
        '</div>';
      }
      const synthesis = res.hits.map((h, idx) => {
        const snippet = h.content.replace(/\\s+/g, ' ').slice(0, 210);
        const scoreTxt = h.similarity !== undefined ? ('cosine=' + h.similarity) : ('fts_rank=' + h.rank_score);
        return '<div style="margin-bottom:0.65rem;">' +
          '<span>Claim ' + (idx + 1) + ': ' + escapeHtml(snippet) + '... </span>' +
          '<button type="button" class="citation-btn" onclick="inspectChunk(' + h.chunk_id + ', this)">' +
            escapeHtml(h.citationLabel) + ' (' + scoreTxt + ')' +
          '</button>' +
          '<a href="' + escapeHtml(h.deepLink) + '" target="_blank" rel="noopener" style="color:var(--accent); font-size:0.8rem; margin-left:0.25rem;">Source ↗</a>' +
        '</div>';
      }).join('');
      return '<div style="border:1px solid var(--border); border-radius:0.45rem; padding:0.75rem; margin-bottom:0.75rem;">' +
        '<h3 style="margin:0 0 0.5rem 0; font-size:0.93rem;">' + escapeHtml(title) + '</h3>' +
        synthesis +
      '</div>';
    }

    async function runQuery() {
      const query = document.getElementById('queryInput').value;
      const mode = document.getElementById('modeSelect').value;
      const res = await fetch('/api/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, mode })
      }).then(r => r.json());

      let html = '';
      if (res.vector) html += renderHitBlock('Chosen: pgvector Semantic Cosine Search (Approved Only)', res.vector);
      if (res.keyword) html += renderHitBlock('Alternative Tried: PostgreSQL Full-Text Keyword Search (tsvector)', res.keyword);
      document.getElementById('resultsArea').innerHTML = html;
      if (res.vector && res.vector.hits && res.vector.hits[0]) {
        inspectChunk(res.vector.hits[0].chunk_id, null);
      }
    }

    document.getElementById('applyAuthBtn').addEventListener('click', () => loadAuditAndChunks());
    document.getElementById('searchForm').addEventListener('submit', (e) => {
      e.preventDefault();
      runQuery();
    });

    document.getElementById('outOfScopeBtn').addEventListener('click', () => {
      document.getElementById('queryInput').value = 'What time does the NJIT campus shuttle bus leave Newark Penn Station?';
      runQuery();
    });

    document.getElementById('ingestForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const msgEl = document.getElementById('ingestMsg');
      msgEl.textContent = 'Checking X-Editorial-Key permission, allowlist, and SHA-256...';
      const resp = await fetch('/api/ingest', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          sourceUrl: document.getElementById('urlInput').value,
          sourceCode: document.getElementById('codeInput').value,
          submittedBy: document.getElementById('handleInput').value,
          title: document.getElementById('titleInput').value,
          license: 'PostgreSQL License',
          markdownText: document.getElementById('mdInput').value
        })
      });
      const data = await resp.json();
      if (!resp.ok) {
        msgEl.innerHTML = '<span style="color:var(--danger);">HTTP ' + resp.status + ' Rejected: ' + escapeHtml(data.error) + '</span>';
      } else {
        msgEl.innerHTML = '<span style="color:var(--ok);">HTTP 201: Ingested ' + data.chunksInserted + ' pending chunks (requires approval by a reviewer != ' + escapeHtml(data.submittedBy) + ').</span>';
        await loadAuditAndChunks();
      }
    });

    loadAuditAndChunks().then(() => runQuery());
  </script>
</body>
</html>`;

export function createAppServer({
  storage,
  editorialApiKey = process.env.EDITORIAL_API_KEY || 'is373-dev-editorial-key',
} = {}) {
  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

      if (req.method === 'GET' && url.pathname === '/') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(INDEX_HTML);
        return;
      }

      if (req.method === 'GET' && (url.pathname === '/api/version' || url.pathname === '/api/health')) {
        sendJson(res, 200, {
          name: 'is373-group-content-system',
          version: RELEASE_VERSION,
          stage: 'Checked Release',
          backend: storage.backendLabel,
          embeddingModel: EMBEDDING_MODEL,
          embeddingDims: EMBEDDING_DIMS,
          permittedDomains: [...PERMITTED_DOMAINS],
          storedTables: ['sources', 'source_chunks'],
          permissions: {
            publicVisitor: ['GET /', 'GET /api/version', 'GET /api/audit', 'GET /api/chunks (approved only)', 'POST /api/search'],
            contributorWithEditorialKey: ['POST /api/ingest (creates pending source_chunks)'],
            distinctReviewerWithEditorialKey: ['POST /api/review (approves/flags chunks where reviewerHandle != submitted_by)'],
          },
        });
        return;
      }

      if (req.method === 'GET' && url.pathname === '/api/audit') {
        const audit = await storage.runProvenanceAudit();
        sendJson(res, 200, audit);
        return;
      }

      if (req.method === 'GET' && url.pathname === '/api/chunks') {
        const editorAccess = hasEditorialPermission(req, editorialApiKey);
        const chunks = await storage.listChunksWithSources({ includeUnapproved: editorAccess });
        sendJson(res, 200, { version: RELEASE_VERSION, editorAccess, chunks });
        return;
      }

      const chunkByIdMatch = req.method === 'GET' && url.pathname.match(/^\/api\/chunks\/(\d+)$/);
      if (chunkByIdMatch) {
        const editorAccess = hasEditorialPermission(req, editorialApiKey);
        const chunk = await storage.getChunkProvenanceById(Number(chunkByIdMatch[1]), {
          includeUnapproved: editorAccess,
        });
        if (!chunk) {
          sendJson(res, 404, {
            error: 'Chunk not found or not yet approved for public viewing.',
          });
          return;
        }
        sendJson(res, 200, { version: RELEASE_VERSION, chunk });
        return;
      }

      if (req.method === 'POST' && url.pathname === '/api/search') {
        const { query, mode = 'both' } = await readJsonBody(req);
        const out = { version: RELEASE_VERSION };
        if (mode === 'vector' || mode === 'both') {
          out.vector = await storage.searchVectorApproved(query, { topK: 3 });
        }
        if (mode === 'keyword' || mode === 'both') {
          out.keyword = await storage.searchKeywordApproved(query, { topK: 3 });
        }
        sendJson(res, 200, out);
        return;
      }

      if (req.method === 'POST' && url.pathname === '/api/ingest') {
        if (!hasEditorialPermission(req, editorialApiKey)) {
          sendJson(res, 403, {
            error: 'Permission denied: valid X-Editorial-Key header is required to ingest sources. Public visitors have read-only access to approved items.',
          });
          return;
        }
        const body = await readJsonBody(req);
        const result = await storage.ingestDocument(body);
        sendJson(res, 201, result);
        return;
      }

      if (req.method === 'POST' && url.pathname === '/api/review') {
        if (!hasEditorialPermission(req, editorialApiKey)) {
          sendJson(res, 403, {
            error: 'Permission denied: valid X-Editorial-Key header is required for editorial review transitions.',
          });
          return;
        }
        const { chunkId, status, reviewerHandle } = await readJsonBody(req);
        const updated = await storage.setChunkReviewStatus(Number(chunkId), status, reviewerHandle);
        sendJson(res, 200, { updated });
        return;
      }

      sendJson(res, 404, { error: 'Not found' });
    } catch (err) {
      const status =
        err.code === 'DUPLICATE_SOURCE'
          ? 409
          : err.code === 'SELF_REVIEW_FORBIDDEN'
            ? 403
            : err.statusCode || 400;
      sendJson(res, status, { error: err.message, code: err.code || 'BAD_REQUEST' });
    }
  });
}

// Start server only when executed directly (`node src/server.js` / `npm start`)
const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  const PORT = Number(process.env.PORT || 8000);
  const storage = new ContentStorage();
  ensureSeeded(storage)
    .then(() => {
      const server = createAppServer({ storage });
      server.listen(PORT, () => {
        console.log(`IS-373 Group Content System v${RELEASE_VERSION} running at http://localhost:${PORT}`);
      });
    })
    .catch((err) => {
      console.error('Failed to start server:', err);
      process.exit(1);
    });
}
