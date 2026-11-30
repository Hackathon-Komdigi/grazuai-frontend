import {
  EMBEDDING_DIMENSIONS,
  EMBEDDING_MODEL,
  VECTOR_COLLECTION,
  getFixture,
  type MockChunk,
  type VectorPayload,
} from "./indexing";
import {
  categoryName,
  getRegulatoryDocuments,
  publicRegulationView,
  type AccessLevel,
  type RegulatoryDocument,
} from "./regulations";

/**
 * Frontend mock of regulatory knowledge retrieval over the shared regulation store.
 * Deterministic keyword matching stands in for embedding + vector search; no LLM,
 * embedding service, or Qdrant call happens here. A trusted backend replaces
 * `retrieveKnowledge` later behind the same query/result shapes.
 */
export type KnowledgeConsumer =
  | "public_chat"
  | "authenticated_chat"
  | "risk_assessment"
  | "ethics_assessment"
  | "compliance_assessment";

export type KnowledgeQuery = {
  query: string;
  consumer: KnowledgeConsumer;
  role: string;
  organizationId?: string | undefined;
  /** Maximum documents returned (one best passage per document). */
  limit?: number;
};

// ---- Consumer access policies (future backend service permissions) ----
export type KnowledgePermission =
  "knowledge.read.public" | "knowledge.read.registered" | "knowledge.read.internal";
export type PrincipalKind = "guest" | "user" | "service";
export interface ConsumerPolicy {
  label: string;
  principal: PrincipalKind;
  /** Service account identity for assessment consumers (future backend credential). */
  serviceId?: string;
  permissions: KnowledgePermission[];
}
const levelPermission: Record<AccessLevel, KnowledgePermission> = {
  public: "knowledge.read.public",
  registered: "knowledge.read.registered",
  internal: "knowledge.read.internal",
};
export const consumerPolicies: Record<KnowledgeConsumer, ConsumerPolicy> = {
  public_chat: {
    label: "Chatbot publik",
    principal: "guest",
    permissions: ["knowledge.read.public"],
  },
  authenticated_chat: {
    label: "GRAZU AI Assistant (akun terdaftar)",
    principal: "user",
    permissions: ["knowledge.read.public", "knowledge.read.registered"],
  },
  risk_assessment: {
    label: "Layanan Penilaian Risiko",
    principal: "service",
    serviceId: "svc-risk-assessment",
    permissions: ["knowledge.read.public", "knowledge.read.registered", "knowledge.read.internal"],
  },
  ethics_assessment: {
    label: "Layanan Penilaian Etika",
    principal: "service",
    serviceId: "svc-ethics-assessment",
    permissions: ["knowledge.read.public", "knowledge.read.registered", "knowledge.read.internal"],
  },
  compliance_assessment: {
    label: "Layanan Kepatuhan Regulasi",
    principal: "service",
    serviceId: "svc-compliance-assessment",
    permissions: ["knowledge.read.public", "knowledge.read.registered", "knowledge.read.internal"],
  },
};
const allLevels: AccessLevel[] = ["public", "registered", "internal"];
export const policyAccessLevels = (c: KnowledgeConsumer): AccessLevel[] =>
  allLevels.filter((l) => consumerPolicies[c].permissions.includes(levelPermission[l]));

/** What a person in this demo role may see on screen. Unknown roles are treated as guests. */
export function viewerAccessLevels(role: string): AccessLevel[] {
  if (role === "superadmin") return allLevels;
  if (role === "admin" || role === "client") return ["public", "registered"];
  return ["public"];
}

/**
 * Stage 2 (authorization). Chat consumers act on behalf of the person, so the role narrows
 * the corpus. Assessment services use their own policy; the role only limits display.
 */
export function authorize(q: KnowledgeQuery): AuthorizationDecision {
  const policy = consumerPolicies[q.consumer];
  const policyLevels = policyAccessLevels(q.consumer);
  const viewer =
    q.consumer === "public_chat" ? (["public"] as AccessLevel[]) : viewerAccessLevels(q.role);
  const corpus =
    policy.principal === "service" ? policyLevels : policyLevels.filter((l) => viewer.includes(l));
  return {
    consumer: q.consumer,
    principal: {
      kind: policy.principal,
      id: policy.serviceId ?? (policy.principal === "guest" ? "guest" : `role:${q.role}`),
      ...(q.consumer !== "public_chat" && { role: q.role }),
      ...(q.organizationId && { organizationId: q.organizationId }),
    },
    corpusAccessLevels: corpus,
    displayAccessLevels: corpus.filter((l) => viewer.includes(l)),
  };
}

/** Published and indexed documents only; outdated documents still cite their indexed revision. */
export function isRetrievable(d: RegulatoryDocument) {
  return (
    d.publicationStatus === "published" &&
    !!d.indexedRevisionId &&
    (d.indexingStatus === "indexed" || d.indexingStatus === "outdated")
  );
}

// ---- Deterministic matching ----
const stopwords = new Set(
  "apa saja yang dan atau di ke dari untuk dengan bagaimana cara ini itu adalah jika saya kami kita anda pada dalam oleh tentang apakah perlu harus bisa dapat akan sudah belum ada tidak juga lebih sebagai serta agar karena hal mana siapa kapan berapa jelaskan tolong mohon terkait".split(
    " ",
  ),
);
export const normalizeQuery = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
const tokensOf = (s: string) =>
  normalizeQuery(s)
    .split(" ")
    .filter((t) => t.length >= 3 && !stopwords.has(t));
/** Term matches when a phrase appears verbatim, or a word matches exactly / by a ≥6-letter prefix. */
function termMatches(term: string, padded: string, tokens: string[]) {
  if (term.includes(" ")) return padded.includes(` ${term} `);
  return tokens.some(
    (t) =>
      t === term ||
      (t.length >= 6 && term.length >= 6 && (t.startsWith(term) || term.startsWith(t))),
  );
}
interface Candidate {
  doc: RegulatoryDocument;
  chunk?: MockChunk;
  excerpt: string;
  matchedTerms: string[];
}
const EXCERPT_MAX = 260;
const clip = (s: string) =>
  s.length > EXCERPT_MAX ? `${s.slice(0, EXCERPT_MAX - 1).trimEnd()}…` : s;

/** Best passage per document: most matched terms, then earliest chunk. */
function bestCandidate(
  doc: RegulatoryDocument,
  padded: string,
  tokens: string[],
): Candidate | null {
  const chunks = getFixture(doc.id)?.chunks.filter((c) => c.keywords?.length) ?? [];
  let best: Candidate | null = null;
  for (const chunk of chunks) {
    const matched = (chunk.keywords ?? []).filter((k) => termMatches(k, padded, tokens));
    if (matched.length && (!best || matched.length > best.matchedTerms.length))
      best = { doc, chunk, excerpt: clip(chunk.content), matchedTerms: matched };
  }
  if (best) return best;
  // Documents without simulated passages (e.g. new uploads) match on safe metadata only.
  const metaTerms = [...new Set(tokensOf(`${doc.title} ${doc.description}`))];
  const matched = metaTerms.filter((t) => termMatches(t, padded, tokens));
  return matched.length ? { doc, excerpt: clip(doc.description), matchedTerms: matched } : null;
}

export interface KnowledgeResult {
  documentId: string;
  title: string;
  categoryId: string;
  categoryName: string;
  excerpt: string;
  /** Indexed revision the excerpt comes from. */
  revisionId: string;
  version: number;
  pageNumber?: number | undefined;
  chunkId?: string;
  section?: string | undefined;
  /** In-app library page for the document. */
  sourceLink: string;
  /** Official external URL, only when recorded on the document. */
  officialUrl?: string;
  accessLevel: AccessLevel;
  documentNumber?: string;
  documentYear?: number;
  effectiveDate?: string;
  issuingInstitution?: string;
  /** Keywords that produced the match; deterministic, not a similarity score. */
  matchedTerms: string[];
}
export interface KnowledgeResponse {
  consumer: KnowledgeConsumer;
  results: KnowledgeResult[];
  /** Sources the service used but the current viewer may not see. */
  withheldCount: number;
  method: "mock_keyword_match";
}

function toResult(c: Candidate): KnowledgeResult {
  // Only fields from the public view are read, so internal notes can never leak.
  const d = publicRegulationView(c.doc);
  const revisionId = d.indexedRevisionId ?? `${d.id}-v${d.version}`;
  const indexedVersion = Number(revisionId.split("-v").at(-1)) || d.version;
  return {
    documentId: d.id,
    title: d.title,
    categoryId: d.categoryId,
    categoryName: categoryName(d.categoryId),
    excerpt: c.excerpt,
    revisionId,
    version: indexedVersion,
    ...(c.chunk && { pageNumber: c.chunk.page, chunkId: c.chunk.id }),
    ...(c.chunk?.section && { section: c.chunk.section }),
    sourceLink: `/regulasi/${d.id}`,
    ...(d.sourceUrl && { officialUrl: d.sourceUrl }),
    accessLevel: d.accessLevel,
    ...(d.documentNumber && { documentNumber: d.documentNumber }),
    ...(d.documentYear && { documentYear: d.documentYear }),
    ...(d.effectiveDate && { effectiveDate: d.effectiveDate }),
    ...(d.issuingInstitution && { issuingInstitution: d.issuingInstitution }),
    matchedTerms: c.matchedTerms,
  };
}

/** Mock pipeline: authorize → metadata filter → keyword match → rank → display filter. */
export function retrieveKnowledge(
  q: KnowledgeQuery,
  docs: RegulatoryDocument[] = getRegulatoryDocuments(),
): KnowledgeResponse {
  const auth = authorize(q);
  const padded = ` ${normalizeQuery(q.query)} `;
  const tokens = tokensOf(q.query);
  const empty: KnowledgeResponse = {
    consumer: q.consumer,
    results: [],
    withheldCount: 0,
    method: "mock_keyword_match",
  };
  if (!tokens.length) return empty;
  const ranked = docs
    .filter((d) => isRetrievable(d) && auth.corpusAccessLevels.includes(d.accessLevel))
    .map((d) => bestCandidate(d, padded, tokens))
    .filter((c): c is Candidate => c !== null)
    .sort(
      (a, b) =>
        b.matchedTerms.length - a.matchedTerms.length ||
        a.doc.id.localeCompare(b.doc.id) ||
        (a.chunk?.index ?? 0) - (b.chunk?.index ?? 0),
    );
  const shown = ranked.filter((c) => auth.displayAccessLevels.includes(c.doc.accessLevel));
  return {
    ...empty,
    results: shown.slice(0, q.limit ?? 3).map(toResult),
    withheldCount: ranked.length - shown.length,
  };
}

// ---- Citations ----
export interface Citation {
  documentId: string;
  title: string;
  revisionId: string;
  version: number;
  /** Human-readable page/section reference. */
  reference: string;
  href: string;
  officialUrl?: string;
  accessLevel: AccessLevel;
  /** Present only on citations assembled and authorized by the backend. */
  backendValidated?: true;
  chunkId?: string;
  article?: string;
  clause?: string;
  sourcePages?: number[];
  excerpt?: string;
}
export function citationReference(r: Pick<KnowledgeResult, "pageNumber" | "section">) {
  const parts = [r.pageNumber ? `Hal. ${r.pageNumber}` : "", r.section ?? ""].filter(Boolean);
  return parts.length ? parts.join(" · ") : "Ringkasan dokumen";
}
export const toCitation = (r: KnowledgeResult): Citation => ({
  documentId: r.documentId,
  title: r.title,
  revisionId: r.revisionId,
  version: r.version,
  reference: citationReference(r),
  href: r.sourceLink,
  ...(r.officialUrl && { officialUrl: r.officialUrl }),
  accessLevel: r.accessLevel,
});

/**
 * Stage 9 (source validation): keep only citations whose document exists, is still
 * retrievable at the cited revision, and is within the allowed access levels.
 */
export function validateCitations(
  citations: Citation[],
  allowed: AccessLevel[],
  docs: RegulatoryDocument[] = getRegulatoryDocuments(),
): SourceValidationResult {
  const valid: Citation[] = [];
  const rejected: SourceValidationResult["rejected"] = [];
  for (const c of citations) {
    if (c.backendValidated) {
      if (allowed.includes(c.accessLevel)) valid.push(c);
      else rejected.push({ citation: c, reason: "Akses tidak diizinkan" });
      continue;
    }
    const d = docs.find((x) => x.id === c.documentId);
    const reason = !d
      ? "Dokumen tidak ditemukan"
      : !isRetrievable(d)
        ? "Dokumen tidak terbit atau belum terindeks"
        : d.indexedRevisionId !== c.revisionId
          ? "Revisi tidak sesuai indeks"
          : !allowed.includes(d.accessLevel)
            ? "Akses tidak diizinkan"
            : c.title !== d.title ||
                c.version !== (Number(d.indexedRevisionId?.split("-v").at(-1)) || d.version) ||
                c.href !== `/regulasi/${d.id}` ||
                c.officialUrl !== (d.sourceUrl || undefined) ||
                c.accessLevel !== d.accessLevel
              ? "Metadata sumber tidak sesuai"
              : (() => {
                  const chunks =
                    getFixture(d.id)?.chunks.filter((chunk) => chunk.keywords?.length) ?? [];
                  const references = chunks.map((chunk) =>
                    citationReference({ pageNumber: chunk.page, section: chunk.section }),
                  );
                  return c.reference === "Ringkasan dokumen" || references.includes(c.reference)
                    ? null
                    : "Referensi sumber tidak ditemukan";
                })();
    if (reason) rejected.push({ citation: c, reason });
    else valid.push(c);
  }
  return { valid, rejected };
}

export const mockAnswerNotice =
  "Jawaban ini disusun otomatis dari cuplikan dokumen melalui pencocokan kata kunci (simulasi), bukan dihasilkan oleh model AI. Rujuk dokumen sumber untuk ketentuan lengkap.";

/** Stage 10 for chat: concise text plus numbered, validated citations. */
export function composeCitedAnswer(
  res: KnowledgeResponse,
  allowed: AccessLevel[],
  intro = "Berikut informasi dari dokumen yang relevan di repositori regulasi GRAZU-AI:",
): { text: string; citations: Citation[] } {
  const { valid } = validateCitations(res.results.map(toCitation), allowed);
  const used = res.results.filter((r) => valid.some((c) => c.documentId === r.documentId));
  if (!used.length) return { text: "", citations: [] };
  const lines = used.map(
    (r, i) => `- ${r.title}${r.section ? ` (${r.section})` : ""}: ${r.excerpt} [${i + 1}]`,
  );
  return {
    text: `${intro}\n${lines.join("\n")}\n\n${mockAnswerNotice}`,
    citations: used.map(toCitation),
  };
}

/** Retrieve and compose in one step, validating citations against what the viewer may see. */
export function answerWithSources(q: KnowledgeQuery, intro?: string) {
  return composeCitedAnswer(retrieveKnowledge(q), authorize(q).displayAccessLevels, intro);
}

// ---- Future RAG pipeline contracts (documentation only; see docs/RAG_ARCHITECTURE.md) ----
/** 1. Query reception */
export interface RagQueryRequest {
  requestId: string;
  query: KnowledgeQuery;
  receivedAt: string;
}
/** 2. Backend authorization — derived from the verified session or service credential, never the browser role. */
export interface AuthorizationDecision {
  consumer: KnowledgeConsumer;
  principal: { kind: PrincipalKind; id: string; role?: string; organizationId?: string };
  /** Access levels the retrieval may search. */
  corpusAccessLevels: AccessLevel[];
  /** Access levels that may be shown to the requesting person. */
  displayAccessLevels: AccessLevel[];
}
/** 3. Query embedding */
export interface QueryEmbeddingRequest {
  text: string;
  model: typeof EMBEDDING_MODEL;
  dimensions: typeof EMBEDDING_DIMENSIONS;
}
export interface QueryEmbedding {
  vector: number[];
  model: string;
}
/** 4. Qdrant payload filtering */
export interface QdrantPayloadFilter {
  must: (
    | { key: "publication_status"; match: { value: "published" } }
    | { key: "access_level"; match: { any: AccessLevel[] } }
    | { key: "category_id"; match: { any: string[] } }
  )[];
}
/** Builds the filter a backend would send; no request is made from the frontend. */
export function buildQdrantFilter(
  auth: AuthorizationDecision,
  categoryIds?: string[],
): QdrantPayloadFilter {
  return {
    must: [
      { key: "publication_status", match: { value: "published" } },
      { key: "access_level", match: { any: auth.corpusAccessLevels } },
      ...(categoryIds?.length
        ? [{ key: "category_id" as const, match: { any: categoryIds } }]
        : []),
    ],
  };
}
/** 5. Vector retrieval */
export interface VectorSearchRequest {
  collection: typeof VECTOR_COLLECTION;
  vector: number[];
  filter: QdrantPayloadFilter;
  limit: number;
}
export interface VectorHit {
  chunkId: string;
  /** Real similarity from the vector database; the mock never invents one. */
  score: number;
  payload: VectorPayload;
}
/** 6. Optional reranking */
export interface RerankRequest {
  query: string;
  hits: VectorHit[];
  topK: number;
}
/** 7. Citation assembly */
export interface CitationAssembly {
  hits: VectorHit[];
  citations: Citation[];
}
/** 8. LLM response generation — context limited to authorized chunks. */
export interface LlmGenerationRequest {
  question: string;
  consumer: KnowledgeConsumer;
  context: { citationIndex: number; excerpt: string }[];
}
export interface LlmGenerationResult {
  text: string;
  citedIndices: number[];
}
/** 9. Source validation */
export interface SourceValidationResult {
  valid: Citation[];
  rejected: { citation: Citation; reason: string }[];
}
/** 10. Final response delivery */
export interface FinalKnowledgeResponse {
  answer: string;
  citations: Citation[];
  generatedBy: "llm" | "mock_keyword_match";
  notice: string;
}
export interface RagPipeline {
  receive(req: RagQueryRequest): Promise<RagQueryRequest>;
  authorize(req: RagQueryRequest): Promise<AuthorizationDecision>;
  embed(req: QueryEmbeddingRequest): Promise<QueryEmbedding>;
  buildFilter(auth: AuthorizationDecision): QdrantPayloadFilter;
  search(req: VectorSearchRequest): Promise<VectorHit[]>;
  rerank?(req: RerankRequest): Promise<VectorHit[]>;
  assembleCitations(hits: VectorHit[]): CitationAssembly;
  generate(req: LlmGenerationRequest): Promise<LlmGenerationResult>;
  validateSources(citations: Citation[], auth: AuthorizationDecision): SourceValidationResult;
  deliver(result: FinalKnowledgeResponse): FinalKnowledgeResponse;
}
