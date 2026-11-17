# IS-373-Group-Project
# IS-373 Group Content System — Shared Project Record

## 1. Research-Review Index
- **Problem, Reader & Research Question:** [Section 2](#2-problem-reader--research-question)
- **Permitted Original Sources:** [Section 3](#3-permitted-original-sources)
- **Architecture Comparison & Decision (Vector vs. Graph):** [Section 4](#4-architecture-comparison--decision)
- **End-to-End Source-to-Output Trace:** [Section 5](#5-end-to-end-source-to-output-trace)
- **Success Criteria & Checkable User Stories:** [Section 6](#6-success-criteria--checkable-user-stories)
- **Peer Trace Review & Decisions Log:** [Section 7](#7-peer-trace-review--decisions-log)
- **Team Contributions & Status (Changed / Checked / Next):** [Section 8](#8-team-contributions--status)

---

## 2. Problem, Reader & Research Question
- **Content ETL & Information Isolation Problem:** Educational, technical, and community knowledge is scattered across fragmented formats (long-form documentation, open-access papers, video transcripts, and isolated chat threads). Copying raw text into single-user AI chats produces unverified summaries without shared provenance, access control, or human review before publishing.
- **Intended Reader / Human Reviewer:** An educator, curriculum lead, or editorial reviewer who needs to synthesize multi-source materials into publishable briefs while verifying every claim against its original source passage.
- **Research Question:** How can a shared retrieval and editorial review pipeline ingest permitted multi-source materials, link generated statements directly to verifiable source chunks, and enable collaborative human approval before publication?

---

## 3. Permitted Original Sources
All ingested content is strictly limited to open-license, public-domain, or team-authored materials to respect copyright and API terms of service. Initial verified source targets include:
1. **Open-Access Technical Documentation (Apache / PostgreSQL / MIT Licenses):**
   - PostgreSQL Official Documentation: `https://www.postgresql.org/docs/current/`
   - `pgvector` Open-Source Documentation: `https://github.com/pgvector/pgvector#readme`
   - Python Official Documentation: `https://docs.python.org/3/`
2. **Open-Access Scholarly & Educational Papers (CC-BY / Public Preprints):**
   - Lewis et al., *Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks* (arXiv CC-BY): `https://arxiv.org/abs/2005.11401`
3. **Permitted Media Transcripts & Team-Authored Notes:**
   - Official closed-caption transcripts from open educational lectures (retrieved via official transcript endpoints) and original Markdown notes authored by team members.

---

## 4. Architecture Comparison & Decision

| Evaluation Criterion | Approach A: PostgreSQL + `pgvector` Hybrid & Background ETL Worker *(Chosen)* | Approach B: Standalone Graph Database (Neo4j) + Entity Extraction Pipeline |
| :--- | :--- | :--- |
| **Storage & Retrieval Model** | **Relational + Vector Hybrid:** PostgreSQL stores strict provenance metadata (`source_url`, `author`, `section`, `review_status`) alongside `pgvector` embeddings for semantic search. | **Property Graph:** Excels at multi-hop entity traversal (`Concept -> cites -> Paper`), but requires complex NLP entity-extraction pipelines. |
| **Resource & Hosting Footprint** | **Lightweight:** Runs inside a single managed PostgreSQL database (e.g., Supabase/Neon/Render) within free-tier hosting limits. | **Heavy:** Requires running a separate JVM-based Neo4j server (~1.5–2 GB idle RAM) alongside relational storage. |
| **Citation Traceability** | Direct foreign-key mapping from each vector chunk to its exact source document, section anchor, and human review state. | Requires custom graph schema enforcement to prevent orphaned nodes or unverified entity merges. |
| **Team Build Velocity** | High — leverages standard SQL, Python/TypeScript, and simple REST/background job endpoints without managing extra infrastructure. | Low — high setup overhead for entity resolution before core retrieval and review UI can be tested. |

- **Chosen Architecture & Justification:** We selected **Approach A (PostgreSQL + `pgvector` Relational-Vector Hybrid)**. Our target reader needs fast semantic retrieval paired with strict, auditable source-passage attribution and editorial review states (`pending`, `flagged`, `approved`). Running `pgvector` inside PostgreSQL fits free-tier student hosting limits while preserving strict relational provenance guarantees.

---

## 5. End-to-End Source-to-Output Trace

**Traced Permitted Source:** `pgvector` Open-Source Documentation (`https://github.com/pgvector/pgvector#readme`)

1. **Ingest:** A contributor submits the permitted URL via the web UI. The backend validates the URL against our permitted-domain allowlist, checks a SHA-256 content hash to prevent duplicate ingestion, and creates a `pending` source record in PostgreSQL.
2. **Transform & Chunk:** A Python ETL script fetches the permitted Markdown/HTML content, preserves heading hierarchy, splits text into ~600-token chunks with 100-token overlap, and attaches section anchors (`#querying`).
3. **Storage & Embedding:** Each chunk is converted into a dense embedding vector and written to PostgreSQL (`source_chunks` table with a `vector` column and a foreign key pointing to the parent `sources` row).
4. **Retrieval & Synthesis:** When the reader queries *"How do I run an approximate nearest neighbor search in pgvector?"*, the backend embeds the query, retrieves the top-$k$ approved chunks via cosine similarity, and generates a draft summary where every claim carries an inline citation ID (`[SRC-01 §Querying]`).
5. **Reviewable Output:** The draft renders in a split-pane review UI: clicking `[SRC-01 §Querying]` highlights the exact stored source passage and original URL, allowing the human reviewer to mark statements as **Verified**, **Flagged (Unsupported)**, or **Approved for Export**.

---

## 6. Success Criteria & Checkable User Stories

### Success Criteria
- **Traceability:** 100% of generated claims in a reviewable draft map to a stored chunk ID and clickable source passage.
- **Hallucination / Missing-Evidence Detection:** Queries lacking supporting chunks in PostgreSQL explicitly return an *"Insufficient permitted source evidence"* flag rather than ungrounded text.
- **Data Integrity:** Duplicate URL submissions are detected before re-embedding, and every stored chunk retains non-null source provenance metadata.
- **Collaborative Workflow:** Adds multi-user source submission, verification, and editorial approval states beyond a single-user chat window.

### Checkable User Stories (Distinct Owners & Reviewers)

| ID | User Story | Acceptance Check (How it reveals failure) | Owner | Reviewer |
| :--- | :--- | :--- | :--- | :--- |
| **US-1** | *As a contributor, I want submitted URLs validated against permitted domains and deduplicated before ingestion.* | Submit 1 disallowed domain and 1 duplicate permitted URL; verify the disallowed URL is rejected and the duplicate does not create redundant chunks. | **Tairi** | **Lukas** |
| **US-2** | *As a system admin, I want documents split into section-aware chunks with source metadata stored in PostgreSQL/`pgvector`.* | Inspect `source_chunks` table after ingesting 1 sample doc; verify non-null `source_url`, `section_title`, and vector dimensions. | **Lukas** | **Megan** |
| **US-3** | *As an educator/reviewer, I want to click any citation in a generated draft and inspect the exact original source passage before publishing.* | Open a generated draft in the review UI, click 3 inline citations, and verify each opens the matching source text and URL. | **Megan** | **Alex** |
| **US-4** | *As an educator/reviewer, I want unsupported claims or out-of-scope questions visibly flagged so I do not publish hallucinated facts.* | Submit a query on a topic absent from ingested sources; verify the UI flags *"No supporting source found"* instead of fabricating an answer. | **Alex** | **Tairi** |

---

## 7. Peer Trace Review & Decisions Log
- **Observed vs. Planned Distinction:**
  - *Observed (Executed):* Initialized shared GitHub repository (`TairiJ/IS-373-Group-Project`) and completed comparative research on vector vs. graph storage tradeoffs for our target editorial workflow.
  - *Planned Peer Trace Walkthrough (To be completed prior to next class):* Team members (**Tairi, Lukas, Megan, Alex**) will walk through the end-to-end trace in Section 5 together prior to the next class session to challenge assumptions around chunk boundaries, duplicate URL handling, and citation UI affordances, and log the resulting design adjustments here before starting Build implementation.
- **Peer Feedback Entry (Pending — Prior to Next Class):**
  - *Reviewer:* `[Teammate / Classmate Name]`
  - *Assumption / Tradeoff Questioned:* `[To be logged after team/peer walkthrough before next class]`
  - *Decision & Documentation Change:* `[To be logged after walkthrough]`

---

## 8. Team Contributions & Status

### Individual Contributions (Plan Stage)
- **Tairi (System Architecture & Ingestion Pipeline Lead — Planned Build Owner for US-1):** Authored the vector-vs-graph architecture decision, mapped the end-to-end source-to-output trace, and owns URL allowlist validation, deduplication, and retrieval orchestration.
- **Lukas (Database Schema & Storage Lead — Planned Build Owner for US-2):** Owns PostgreSQL + `pgvector` schema design (`sources` and `source_chunks` provenance tables) and reviews ingestion validation (US-1).
- **Megan (Editorial Review UI & Citation Traceability Lead — Planned Build Owner for US-3):** Owns the split-pane source-citation review interface and reviews chunked metadata storage (US-2).
- **Alex (ETL Parser & Grounding Validation Lead — Planned Build Owner for US-4):** Owns the section-aware chunking parser and out-of-scope claim flagging logic, and reviews citation UI traceability (US-3).

### Status Summary (Plan Milestone)
- **Changed:** Created shared team repository (`TairiJ/IS-373-Group-Project`), defined the content ETL problem and target editorial reader, verified permitted open-license sources, documented the PostgreSQL/`pgvector` architecture decision, mapped the end-to-end citation trace, and assigned separated owners and reviewers across 4 checkable user stories.
- **Checked:**
  - *Observed (Executed):* Verified repository setup (`TairiJ/IS-373-Group-Project`) and validated open-license source accessibility.
  - *Planned (Not Yet Executed):* Pre-class peer trace walkthrough (Section 7), ETL chunking test, `pgvector` similarity + citation accuracy test, and end-to-end UI acceptance checks (US-1 through US-4).
- **Next (Prior to Next Class & Build Stage):** Complete the team peer trace walkthrough in Section 7, initialize the PostgreSQL/`pgvector` schema and Python ETL pipeline in the shared repository, and deploy the hosted Build milestone.
