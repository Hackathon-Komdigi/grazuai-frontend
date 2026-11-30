import { useDemoRole } from "@/lib/demo-roles";
import { useRegulatoryCategories, useRegulatoryDocuments } from "@/lib/regulations";
import {
  authorize,
  retrieveKnowledge,
  toCitation,
  validateCitations,
  type KnowledgeConsumer,
} from "@/lib/regulatory-retrieval";
import { RegulatoryCitations } from "./regulatory-citations";

export interface SupportingRecommendation {
  label: string;
  query: string;
}

/** No assessment score is changed; service and display permissions remain distinct. */
export function RegulatorySupport({
  consumer,
  recommendations,
  organizationId,
}: {
  consumer: Extract<
    KnowledgeConsumer,
    "risk_assessment" | "ethics_assessment" | "compliance_assessment"
  >;
  recommendations: SupportingRecommendation[];
  organizationId?: string;
}) {
  const { role } = useDemoRole();
  const documents = useRegulatoryDocuments();
  useRegulatoryCategories();
  return (
    <section className="my-6 border-y py-5" aria-label="Dasar Regulasi & Pedoman">
      <h2 className="text-base font-semibold">Dasar Regulasi & Pedoman</h2>
      <p className="mt-2 text-xs leading-5 text-muted-foreground">
        Referensi pendukung dipilih melalui pencocokan kata kunci. Cuplikan merupakan ringkasan
        ilustratif, bukan kutipan hukum resmi. Sumber ini tidak menetapkan hasil penilaian atau
        keputusan kepatuhan resmi dan tetap memerlukan tinjauan manusia.
      </p>
      <div className="mt-4 divide-y">
        {recommendations.map((recommendation) => {
          const query = { query: recommendation.query, consumer, role, organizationId, limit: 2 };
          const response = retrieveKnowledge(query, documents);
          const { valid } = validateCitations(
            response.results.map(toCitation),
            authorize(query).displayAccessLevels,
            documents,
          );
          const results = response.results.filter((result) =>
            valid.some((citation) => citation.documentId === result.documentId),
          );
          return (
            <div key={recommendation.label} className="min-w-0 py-4">
              <h3 className="text-sm font-medium">{recommendation.label}</h3>
              {!results.length && (
                <p className="mt-2 text-xs text-muted-foreground">
                  Belum ada sumber relevan yang dapat ditampilkan untuk rekomendasi ini.
                </p>
              )}
              {results.map((result) => (
                <div key={result.documentId} className="mt-3 min-w-0 text-xs leading-6">
                  <p className="font-medium">
                    {result.title} · {result.categoryName}
                  </p>
                  <p className="mt-1 break-words text-muted-foreground">{result.excerpt}</p>
                  {result.effectiveDate && (
                    <p className="mt-1 text-muted-foreground">
                      Berlaku:{" "}
                      {new Date(result.effectiveDate).toLocaleDateString("id-ID", {
                        dateStyle: "long",
                      })}
                    </p>
                  )}
                </div>
              ))}
              <RegulatoryCitations citations={valid} role={role} />
            </div>
          );
        })}
      </div>
    </section>
  );
}
