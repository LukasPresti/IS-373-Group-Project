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
  <title>Verified Knowledge Hub — Human-Reviewed Answers</title>
  <style>
    :root {
      --bg: #f4f6fb;
      --surface: #ffffff;
      --surface-soft: #f8fafc;
      --border: #e2e8f0;
      --border-strong: #cbd5e1;
      --text: #0f172a;
      --text-secondary: #475569;
      --muted: #64748b;
      --primary: #2563eb;
      --primary-hover: #1d4ed8;
      --primary-soft: #eff6ff;
      --ok: #059669;
      --ok-soft: #ecfdf5;
      --warn: #d97706;
      --warn-soft: #fffbeb;
      --danger: #dc2626;
      --danger-soft: #fef2f2;
      --shadow-sm: 0 1px 2px rgba(15, 23, 42, 0.05);
      --shadow-md: 0 4px 16px rgba(15, 23, 42, 0.06);
      --radius: 14px;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: var(--bg);
      color: var(--text);
      line-height: 1.6;
      -webkit-font-smoothing: antialiased;
    }
    a { color: var(--primary); text-decoration: none; }
    a:hover { text-decoration: underline; }

    /* Top Navigation */
    .topbar {
      background: var(--surface);
      border-bottom: 1px solid var(--border);
      position: sticky;
      top: 0;
      z-index: 20;
      box-shadow: var(--shadow-sm);
    }
    .topbar-inner {
      max-width: 1240px;
      margin: 0 auto;
      padding: 0.85rem 1.25rem;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 0.9rem;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 0.75rem;
    }
    .brand-icon {
      width: 40px;
      height: 40px;
      border-radius: 11px;
      background: linear-gradient(135deg, #2563eb, #4f46e5);
      color: #fff;
      display: grid;
      place-items: center;
      font-weight: 800;
      font-size: 1.1rem;
      box-shadow: 0 4px 10px rgba(37, 99, 235, 0.25);
      flex-shrink: 0;
    }
    .brand h1 {
      margin: 0;
      font-size: 1.12rem;
      font-weight: 700;
      letter-spacing: -0.01em;
    }
    .brand p {
      margin: 0;
      font-size: 0.82rem;
      color: var(--muted);
    }

    .nav-tabs {
      display: inline-flex;
      background: var(--surface-soft);
      border: 1px solid var(--border);
      padding: 0.25rem;
      border-radius: 12px;
      gap: 0.25rem;
    }
    .nav-tab {
      min-height: 38px;
      padding: 0.4rem 0.9rem;
      border: none;
      background: transparent;
      color: var(--text-secondary);
      font-weight: 600;
      font-size: 0.88rem;
      border-radius: 9px;
      cursor: pointer;
      transition: all 0.15s ease;
    }
    .nav-tab:hover { color: var(--text); background: rgba(255,255,255,0.7); }
    .nav-tab.active {
      background: var(--surface);
      color: var(--primary);
      box-shadow: var(--shadow-sm);
    }

    .auth-actions {
      display: flex;
      align-items: center;
      gap: 0.6rem;
    }
    .role-pill {
      display: inline-flex;
      align-items: center;
      gap: 0.4rem;
      padding: 0.35rem 0.75rem;
      border-radius: 999px;
      font-size: 0.8rem;
      font-weight: 600;
      background: var(--surface-soft);
      border: 1px solid var(--border);
      color: var(--text-secondary);
    }
    .role-pill.editor {
      background: var(--ok-soft);
      border-color: #a7f3d0;
      color: var(--ok);
    }
    .role-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: var(--muted);
    }
    .role-pill.editor .role-dot { background: var(--ok); }

    /* Collapsible Editor Bar */
    .editor-drawer {
      background: #f1f5f9;
      border-top: 1px solid var(--border);
      padding: 0.85rem 1.25rem;
      display: none;
    }
    .editor-drawer.open { display: block; }
    .editor-drawer-inner {
      max-width: 1240px;
      margin: 0 auto;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.75rem;
      font-size: 0.88rem;
    }
    .editor-drawer input {
      width: auto;
      min-width: 200px;
      margin: 0;
      padding: 0.45rem 0.7rem;
      background: var(--surface);
    }

    /* Main Layout */
    .container {
      max-width: 1240px;
      margin: 0 auto;
      padding: 1.5rem 1.25rem 2.5rem;
    }
    .workspace-grid {
      display: grid;
      grid-template-columns: 1.18fr 0.82fr;
      gap: 1.25rem;
      align-items: start;
    }
    .workspace-grid.single-col {
      grid-template-columns: 1fr;
      max-width: 780px;
      margin: 0 auto;
    }
    @media (max-width: 900px) {
      .workspace-grid { grid-template-columns: 1fr; }
    }

    .card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: var(--radius);
      padding: 1.35rem;
      box-shadow: var(--shadow-md);
      margin-bottom: 1.25rem;
    }
    .card-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 0.75rem;
      margin-bottom: 0.9rem;
    }
    .card h2 {
      margin: 0;
      font-size: 1.12rem;
      font-weight: 700;
      letter-spacing: -0.01em;
    }
    .card-sub {
      margin: 0.25rem 0 0;
      font-size: 0.88rem;
      color: var(--text-secondary);
    }

    /* Form Controls */
    label {
      display: block;
      font-size: 0.85rem;
      font-weight: 600;
      color: var(--text-secondary);
      margin-bottom: 0.35rem;
    }
    input, select, textarea {
      width: 100%;
      font: inherit;
      font-size: 0.95rem;
      padding: 0.65rem 0.85rem;
      border: 1px solid var(--border-strong);
      border-radius: 10px;
      background: var(--surface);
      color: var(--text);
      margin-bottom: 0.85rem;
      transition: border-color 0.15s ease, box-shadow 0.15s ease;
    }
    input:focus, select:focus, textarea:focus {
      outline: none;
      border-color: var(--primary);
      box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.15);
    }
    button {
      font: inherit;
      font-size: 0.9rem;
      font-weight: 600;
      min-height: 44px;
      padding: 0.55rem 1.1rem;
      border-radius: 10px;
      border: 1px solid transparent;
      background: var(--primary);
      color: #fff;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.4rem;
      transition: background 0.15s ease, transform 0.05s ease;
    }
    button:hover { background: var(--primary-hover); }
    button:active { transform: translateY(1px); }
    button.secondary {
      background: var(--surface);
      border-color: var(--border-strong);
      color: var(--text);
    }
    button.secondary:hover { background: var(--surface-soft); }
    button.sm {
      min-height: 36px;
      padding: 0.35rem 0.75rem;
      font-size: 0.82rem;
      border-radius: 8px;
    }
    button.chip {
      min-height: 34px;
      padding: 0.3rem 0.75rem;
      font-size: 0.82rem;
      font-weight: 500;
      background: var(--primary-soft);
      color: var(--primary);
      border: 1px solid #bfdbfe;
      border-radius: 999px;
    }
    button.chip:hover { background: #dbeafe; }
    button:focus-visible, a:focus-visible, input:focus-visible, select:focus-visible, textarea:focus-visible {
      outline: 3px solid #f59e0b;
      outline-offset: 2px;
    }

    /* Badges & Status */
    .badge {
      display: inline-flex;
      align-items: center;
      padding: 0.2rem 0.6rem;
      border-radius: 999px;
      font-size: 0.76rem;
      font-weight: 600;
      letter-spacing: 0.01em;
    }
    .badge.approved { background: var(--ok-soft); color: var(--ok); border: 1px solid #a7f3d0; }
    .badge.pending { background: var(--warn-soft); color: var(--warn); border: 1px solid #fde68a; }
    .badge.flagged { background: var(--danger-soft); color: var(--danger); border: 1px solid #fecaca; }
    .badge.match { background: var(--primary-soft); color: var(--primary); border: 1px solid #bfdbfe; }

    /* Quick Try Row */
    .examples-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.45rem;
      margin-bottom: 1rem;
    }
    .examples-label {
      font-size: 0.82rem;
      color: var(--muted);
      font-weight: 600;
    }

    /* Search Result / Answer Cards */
    .result-group {
      margin-top: 1.25rem;
    }
    .result-group-title {
      font-size: 0.92rem;
      font-weight: 700;
      color: var(--text-secondary);
      text-transform: uppercase;
      letter-spacing: 0.04em;
      margin: 0 0 0.75rem;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .answer-card {
      background: var(--surface-soft);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 1rem 1.1rem;
      margin-bottom: 0.85rem;
      transition: border-color 0.15s ease;
    }
    .answer-card:hover { border-color: #93c5fd; }
    .answer-top {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 0.5rem;
      margin-bottom: 0.5rem;
    }
    .answer-title {
      font-weight: 700;
      font-size: 0.95rem;
      color: var(--text);
    }
    .answer-snippet {
      margin: 0 0 0.85rem;
      font-size: 0.94rem;
      color: var(--text-secondary);
    }
    .answer-actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.65rem;
    }
    .meta-note {
      font-size: 0.8rem;
      color: var(--muted);
    }

    /* Alert Boxes */
    .alert {
      padding: 0.9rem 1rem;
      border-radius: 10px;
      font-size: 0.9rem;
      margin-top: 0.75rem;
    }
    .alert.warn {
      background: var(--warn-soft);
      border: 1px solid #fde68a;
      color: #92400e;
    }
    .alert.error {
      background: var(--danger-soft);
      border: 1px solid #fecaca;
      color: #991b1b;
    }
    .alert.ok {
      background: var(--ok-soft);
      border: 1px solid #a7f3d0;
      color: #065f46;
    }
    .alert.info {
      background: var(--primary-soft);
      border: 1px solid #bfdbfe;
      color: #1e40af;
    }

    /* Sticky Inspector */
    .inspector-sticky {
      position: sticky;
      top: 84px;
    }
    .passage-box {
      background: var(--surface-soft);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 1rem;
      font-size: 0.92rem;
      color: var(--text);
      white-space: pre-wrap;
      word-break: break-word;
      max-height: 320px;
      overflow-y: auto;
      line-height: 1.65;
    }
    .meta-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 0.6rem;
      margin: 0.85rem 0;
      padding: 0.8rem;
      background: var(--surface-soft);
      border: 1px solid var(--border);
      border-radius: 10px;
      font-size: 0.84rem;
    }
    .meta-item span {
      display: block;
      font-size: 0.75rem;
      color: var(--muted);
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.03em;
    }
    .meta-item strong { color: var(--text); }

    details.tech-details {
      margin-top: 0.85rem;
      font-size: 0.82rem;
      color: var(--muted);
    }
    details.tech-details summary {
      cursor: pointer;
      font-weight: 600;
      color: var(--text-secondary);
    }
    details.tech-details code {
      background: #e2e8f0;
      padding: 0.1rem 0.35rem;
      border-radius: 4px;
      color: var(--text);
    }

    /* Library List */
    .chunk-row {
      border-top: 1px solid var(--border);
      padding: 0.85rem 0;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 0.75rem;
      flex-wrap: wrap;
    }
    .chunk-row:first-child { border-top: none; padding-top: 0; }

    .hidden { display: none !important; }

    footer {
      max-width: 1240px;
      margin: 0 auto;
      padding: 0 1.25rem 2rem;
      font-size: 0.82rem;
      color: var(--muted);
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: 0.5rem;
    }
  </style>
</head>
<body>
  <header class="topbar">
    <div class="topbar-inner">
      <div class="brand">
        <div class="brand-icon" aria-hidden="true">✓</div>
        <div>
          <h1>Verified Knowledge Hub</h1>
          <p>Answers backed by human-approved sources—no unverified guesses</p>
        </div>
      </div>

      <nav class="nav-tabs" aria-label="Primary sections">
        <button type="button" class="nav-tab active" data-tab="ask">Ask a Question</button>
        <button type="button" class="nav-tab" data-tab="library">Source Library</button>
        <button type="button" class="nav-tab" data-tab="add">Add Source</button>
      </nav>

      <div class="auth-actions">
        <span id="rolePill" class="role-pill">
          <span class="role-dot"></span>
          <span id="roleStatus">Visitor (Read-Only)</span>
        </span>
        <button type="button" class="secondary sm" id="toggleEditorBtn">Editor Sign-In</button>
      </div>
    </div>

    <div id="editorDrawer" class="editor-drawer" role="region" aria-label="Editor Sign-In Controls">
      <div class="editor-drawer-inner">
        <strong>Editor Access:</strong>
        <label for="apiKeyInput" style="margin:0;">Passkey</label>
        <input id="apiKeyInput" type="password" placeholder="Leave blank for Visitor mode" />
        <label for="reviewerHandleInput" style="margin:0;">Your Reviewer Name</label>
        <input id="reviewerHandleInput" type="text" value="megan" aria-label="Reviewer Handle" />
        <button type="button" class="sm" id="applyAuthBtn">Unlock & Refresh</button>
        <span class="meta-note">Visitors can search & verify sources freely. Adding or approving sources requires an editor passkey.</span>
      </div>
    </div>
  </header>

  <main class="container">
    <div id="workspaceGrid" class="workspace-grid">
      <!-- LEFT COLUMN -->
      <div>
        <!-- TAB 1: ASK A QUESTION -->
        <section id="tab-ask" aria-label="Ask a Question">
          <div class="card">
            <div class="card-header">
              <div>
                <h2>Ask a Question</h2>
                <p class="card-sub">Every answer comes directly from passages checked and approved by a team reviewer.</p>
              </div>
            </div>

            <div class="examples-row">
              <span class="examples-label">Try an example:</span>
              <button type="button" class="chip" id="exampleFilterBtn">Why does WHERE return too few results?</button>
              <button type="button" class="chip" id="outOfScopeBtn">Test an unknown topic (no guessing)</button>
            </div>

            <form id="searchForm">
              <label for="queryInput">What would you like to know?</label>
              <input id="queryInput" type="text" value="Why does adding a WHERE filter return too few results from an approximate index?" placeholder="Type your question here..." required />

              <div style="display:flex; flex-wrap:wrap; gap:0.75rem; align-items:flex-end;">
                <div style="flex:1; min-width:240px;">
                  <label for="modeSelect">How should we search?</label>
                  <select id="modeSelect" style="margin-bottom:0;">
                    <option value="vector">Smart Meaning Search (AI Vector — Recommended)</option>
                    <option value="keyword">Exact Word Match (PostgreSQL Full-Text Keyword Search)</option>
                    <option value="both">Compare Both Side-by-Side</option>
                  </select>
                </div>
                <button type="submit">Find Verified Answer</button>
              </div>
            </form>

            <div id="resultsArea"></div>
          </div>
        </section>

        <!-- TAB 2: SOURCE LIBRARY & REVIEW -->
        <section id="tab-library" class="hidden" aria-label="Source Library and Review">
          <div class="card">
            <div class="card-header">
              <div>
                <h2>Source Library & Review Queue</h2>
                <p class="card-sub">Browse approved passages, or sign in as an editor to approve or flag new submissions.</p>
              </div>
              <span id="libraryCountBadge" class="badge match">0 passages</span>
            </div>
            <div id="reviewMsg"></div>
            <div id="chunksList" style="max-height:560px; overflow-y:auto; margin-top:0.75rem;"></div>
          </div>
        </section>

        <!-- TAB 3: ADD A SOURCE -->
        <section id="tab-add" class="hidden" aria-label="Add a Permitted Source">
          <div class="card">
            <div class="card-header">
              <div>
                <h2>Add a Trusted Source</h2>
                <p class="card-sub">Submit open-license documentation (GitHub, PostgreSQL, Python Docs, or arXiv). New additions stay hidden from visitors until a second teammate reviews and approves them.</p>
              </div>
            </div>

            <div id="addAccessNotice" class="alert info" style="margin-top:0; margin-bottom:1rem;">
              Currently in <strong>Visitor (Read-Only)</strong> mode. Trying to submit without an Editor Passkey will be safely blocked.
            </div>

            <form id="ingestForm">
              <label for="urlInput">Source Webpage Link (must be from an approved domain)</label>
              <input id="urlInput" type="url" value="https://www.postgresql.org/docs/current/indexes-partial.html" required />

              <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.75rem;">
                <div>
                  <label for="codeInput">Short Reference Code</label>
                  <input id="codeInput" type="text" value="SRC-02" required />
                </div>
                <div>
                  <label for="handleInput">Your Username (no email)</label>
                  <input id="handleInput" type="text" value="lukaspresti" required />
                </div>
              </div>

              <label for="titleInput">Document Title & License</label>
              <input id="titleInput" type="text" value="PostgreSQL Partial Indexes (PostgreSQL License)" required />

              <label for="mdInput">Passage Text</label>
              <textarea id="mdInput" rows="4">## Partial Indexes
A partial index is built over a subset of a table defined by a WHERE predicate, keeping index size small and speeding filtered queries.</textarea>

              <button type="submit">Submit for Teammate Review</button>
            </form>
            <div id="ingestMsg"></div>
          </div>
        </section>
      </div>

      <!-- RIGHT COLUMN: SOURCE PROOF INSPECTOR -->
      <aside id="inspectorPanel" class="inspector-sticky" aria-label="Source Proof Panel">
        <div class="card" id="inspectorCard" tabindex="-1">
          <div class="card-header">
            <div>
              <h2>Source Proof & Approval</h2>
              <p class="card-sub">Verify the exact original text and who approved it.</p>
            </div>
          </div>
          <div id="inspectorBody" style="color:var(--text-secondary); font-size:0.92rem;">
            Select <strong>See Source Proof</strong> on any answer to read the exact original passage, check who reviewed it, and open the original website.
          </div>
        </div>
      </aside>
    </div>
  </main>

  <footer>
    <span id="auditSummary">Loading system status...</span>
    <span>Press <strong>Esc</strong> anytime to clear the Source Proof panel</span>
  </footer>

  <script>
    let cachedChunks = new Map();
    let lastTriggerBtn = null;
    let currentTab = 'ask';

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

    function cleanSnippet(text) {
      return String(text || '')
        .replace(/^#{1,6}\\s+/gm, '')
        .replace(/\`\`\`[\\s\\S]*?\`\`\`/g, '[code example]')
        .replace(/\`([^\`]+)\`/g, '$1')
        .replace(/\\s+/g, ' ')
        .trim()
        .slice(0, 220);
    }

    function statusLabel(status) {
      if (status === 'approved') return 'Human-Approved';
      if (status === 'pending') return 'Needs Review';
      if (status === 'flagged') return 'Flagged';
      return status;
    }

    function switchTab(tab) {
      currentTab = tab;
      document.querySelectorAll('.nav-tab').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tab === tab);
      });
      ['ask', 'library', 'add'].forEach(t => {
        document.getElementById('tab-' + t).classList.toggle('hidden', t !== tab);
      });
      const showInspector = (tab === 'ask' || tab === 'library');
      document.getElementById('inspectorPanel').classList.toggle('hidden', !showInspector);
      document.getElementById('workspaceGrid').classList.toggle('single-col', !showInspector);
    }

    document.querySelectorAll('.nav-tab').forEach(btn => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    document.getElementById('toggleEditorBtn').addEventListener('click', () => {
      document.getElementById('editorDrawer').classList.toggle('open');
    });

    async function loadAuditAndChunks() {
      const [auditRes, chunksRes] = await Promise.all([
        fetch('/api/audit').then(r => r.json()),
        fetch('/api/chunks', { headers: authHeaders() }).then(r => r.json())
      ]);

      const rolePill = document.getElementById('rolePill');
      const roleStatus = document.getElementById('roleStatus');
      const addNotice = document.getElementById('addAccessNotice');
      const reviewerName = document.getElementById('reviewerHandleInput').value.trim() || 'editor';

      if (chunksRes.editorAccess) {
        rolePill.classList.add('editor');
        roleStatus.textContent = 'Editor Mode (@' + reviewerName + ')';
        addNotice.className = 'alert ok';
        addNotice.innerHTML = '<strong>Editor Mode Active:</strong> You can submit new sources and review pending passages.';
      } else {
        rolePill.classList.remove('editor');
        roleStatus.textContent = 'Visitor (Read-Only)';
        addNotice.className = 'alert info';
        addNotice.innerHTML = 'Currently in <strong>Visitor (Read-Only)</strong> mode. Only signed-in editors can submit or approve sources—trying without a passkey will be blocked.';
      }

      document.getElementById('auditSummary').innerHTML =
        'Checked Release <strong>v' + escapeHtml(auditRes.version) + '</strong> · ' +
        '<strong>' + auditRes.total_chunks + '</strong> verified passages · ' +
        '<strong>' + auditRes.provenance_completeness_pct + '%</strong> source-linked';

      document.getElementById('libraryCountBadge').textContent = chunksRes.chunks.length + ' passages';

      cachedChunks.clear();
      const listEl = document.getElementById('chunksList');
      listEl.innerHTML = chunksRes.chunks.map(c => {
        cachedChunks.set(Number(c.chunk_id), c);
        return '<div class="chunk-row">' +
          '<div style="flex:1; min-width:220px;">' +
            '<div style="display:flex; align-items:center; gap:0.5rem; flex-wrap:wrap;">' +
              '<strong>' + escapeHtml(c.section_title) + '</strong>' +
              '<span class="badge ' + escapeHtml(c.review_status) + '">' + escapeHtml(statusLabel(c.review_status)) + '</span>' +
            '</div>' +
            '<div class="meta-note">' +
              escapeHtml(c.source_code) + ' · Added by <strong>@' + escapeHtml(c.submitted_by) + '</strong>' +
              (c.reviewed_by ? (' · Checked by <strong>@' + escapeHtml(c.reviewed_by) + '</strong>') : ' · Waiting for review') +
            '</div>' +
          '</div>' +
          '<div style="display:flex; gap:0.4rem; flex-wrap:wrap;">' +
            '<button type="button" class="sm" onclick="inspectChunk(' + c.chunk_id + ', this)">View Proof</button>' +
            '<button type="button" class="secondary sm" onclick="setStatus(' + c.chunk_id + ', \\'approved\\')">Approve</button>' +
            '<button type="button" class="secondary sm" onclick="setStatus(' + c.chunk_id + ', \\'flagged\\')">Flag</button>' +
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
        '<div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem; flex-wrap:wrap; margin-bottom:0.6rem;">' +
          '<strong style="font-size:1.02rem; color:var(--text);">' + escapeHtml(c.section_title) + '</strong>' +
          '<span class="badge ' + escapeHtml(c.review_status) + '">' + escapeHtml(statusLabel(c.review_status)) + '</span>' +
        '</div>' +
        '<div class="meta-grid">' +
          '<div class="meta-item"><span>Source</span><strong>' + escapeHtml(c.source_code) + ' (' + escapeHtml(c.license) + ')</strong></div>' +
          '<div class="meta-item"><span>Checked Date</span><strong>' + escapeHtml(String(c.source_checked_on || '').slice(0, 10)) + '</strong></div>' +
          '<div class="meta-item"><span>Added By</span><strong>@' + escapeHtml(c.submitted_by) + '</strong></div>' +
          '<div class="meta-item"><span>Verified By</span><strong>' + (c.reviewed_by ? '@' + escapeHtml(c.reviewed_by) : 'Pending Review') + '</strong></div>' +
        '</div>' +
        '<div style="margin-bottom:0.85rem;">' +
          '<a href="' + escapeHtml(deepLink) + '" target="_blank" rel="noopener" style="display:inline-flex; align-items:center; gap:0.35rem; font-weight:600; font-size:0.9rem;">Read Original Source Passage ↗</a>' +
        '</div>' +
        '<div class="passage-box">' + escapeHtml(c.content) + '</div>' +
        '<details class="tech-details">' +
          '<summary>Technical & Database Verification Details</summary>' +
          '<div style="margin-top:0.5rem; line-height:1.7;">' +
            'Record ID: <code>sources.id=' + c.source_id + '</code> → <code>source_chunks.id=' + c.chunk_id + '</code><br/>' +
            'Content Fingerprint (SHA-256): <code>' + escapeHtml((c.content_sha256 || '').slice(0, 16)) + '...</code><br/>' +
            'Direct URL: <code>' + escapeHtml(deepLink) + '</code>' +
          '</div>' +
        '</details>';
      document.getElementById('inspectorCard').focus();
    };

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        document.getElementById('inspectorBody').innerHTML =
          'Panel cleared. Select <strong>See Source Proof</strong> on any answer to verify its source.';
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
        const hint = resp.status === 403 && !document.getElementById('apiKeyInput').value.trim()
          ? ' Click "Editor Sign-In" at the top right to enter an editor passkey.'
          : '';
        msgEl.innerHTML = '<div class="alert error"><strong>Action blocked:</strong> ' + escapeHtml(data.error) + hint + '</div>';
      } else {
        msgEl.innerHTML = '<div class="alert ok">Passage marked <strong>' + escapeHtml(statusLabel(status)) + '</strong> by <strong>@' + escapeHtml(reviewerHandle) + '</strong>.</div>';
        await loadAuditAndChunks();
      }
    };

    function renderHitBlock(title, res) {
      if (res.insufficientEvidence) {
        return '<div class="result-group">' +
          '<div class="result-group-title"><span>' + escapeHtml(title) + '</span></div>' +
          '<div class="alert warn">' +
            '<strong>No verified answer found.</strong> We couldn\\'t find enough approved information in our library to answer this safely, so we won\\'t make up an answer.' +
          '</div>' +
        '</div>';
      }
      const cards = res.hits.map((h, idx) => {
        const snippet = cleanSnippet(h.content);
        const matchLabel = h.similarity !== undefined
          ? ('Relevance: ' + Math.round(Number(h.similarity) * 100) + '%')
          : ('Keyword Score: ' + h.rank_score);
        return '<div class="answer-card">' +
          '<div class="answer-top">' +
            '<span class="answer-title">' + (idx + 1) + '. ' + escapeHtml(h.section_title || h.citationLabel) + '</span>' +
            '<span class="badge match">' + escapeHtml(matchLabel) + '</span>' +
          '</div>' +
          '<p class="answer-snippet">' + escapeHtml(snippet) + '...</p>' +
          '<div class="answer-actions">' +
            '<button type="button" class="sm" onclick="inspectChunk(' + h.chunk_id + ', this)">See Source Proof</button>' +
            '<a href="' + escapeHtml(h.deepLink) + '" target="_blank" rel="noopener" style="font-size:0.86rem; font-weight:600;">Open Original ↗</a>' +
            '<span class="meta-note">Approved by @' + escapeHtml(h.reviewed_by || 'reviewer') + '</span>' +
          '</div>' +
        '</div>';
      }).join('');

      return '<div class="result-group">' +
        '<div class="result-group-title"><span>' + escapeHtml(title) + '</span><span>' + res.hits.length + ' verified matches</span></div>' +
        cards +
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
      if (res.vector) html += renderHitBlock('Smart Meaning Search (AI Vector)', res.vector);
      if (res.keyword) html += renderHitBlock('Exact Word Match (Keyword Search)', res.keyword);
      document.getElementById('resultsArea').innerHTML = html;

      const firstHit = (res.vector && res.vector.hits && res.vector.hits[0])
        || (res.keyword && res.keyword.hits && res.keyword.hits[0]);
      if (firstHit) {
        inspectChunk(firstHit.chunk_id, null);
      }
    }

    document.getElementById('applyAuthBtn').addEventListener('click', () => loadAuditAndChunks());
    document.getElementById('searchForm').addEventListener('submit', (e) => {
      e.preventDefault();
      runQuery();
    });

    document.getElementById('exampleFilterBtn').addEventListener('click', () => {
      document.getElementById('queryInput').value = 'Why does adding a WHERE filter return too few results from an approximate index?';
      runQuery();
    });

    document.getElementById('outOfScopeBtn').addEventListener('click', () => {
      document.getElementById('queryInput').value = 'What time does the NJIT campus shuttle bus leave Newark Penn Station?';
      runQuery();
    });

    document.getElementById('ingestForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const msgEl = document.getElementById('ingestMsg');
      msgEl.innerHTML = '<div class="alert info">Checking permissions and validating source...</div>';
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
        const hint = resp.status === 403 && !document.getElementById('apiKeyInput').value.trim()
          ? ' Click "Editor Sign-In" at the top right to enter an editor passkey.'
          : '';
        msgEl.innerHTML = '<div class="alert error"><strong>Could not add source:</strong> ' + escapeHtml(data.error) + hint + '</div>';
      } else {
        msgEl.innerHTML = '<div class="alert ok"><strong>Submitted!</strong> Added ' + data.chunksInserted + ' passages for review. A teammate other than <strong>@' + escapeHtml(data.submittedBy) + '</strong> must approve them before visitors can see them.</div>';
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
