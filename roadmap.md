# Database preparation
- [x] Check existing regulatory migration against the supplied database-only requirements and complete gaps.
- [x] Check targeted integrity tests and regulatory data model documentation; complete gaps.
- [x] Apply pending up migrations to the supplied PostgreSQL if reachable; verify status and critical constraints without down migrations.
- [x] Report actual migration status and stop after database preparation.

# Regulatory upload integration
- [ ] Current request: finish the pending Go upload API, durable MinIO storage, PostgreSQL logging, embedding processing and Qdrant indexing using supplied service configuration.
- [ ] Implement authenticated Go regulatory API with durable MinIO uploads and PostgreSQL version/job records.
- [ ] Implement bounded, database-locked processing with extraction, dense/sparse embeddings, Qdrant verification and safe activation.
- [ ] Connect policy page and Go sign-in; verify upload and durable readback.
- [ ] Configure service credentials and externally reachable Go API; document deployment and actual verification status.
# Policy backend Phase 1A
- [x] Phase 1C frontend: connect manager policy table and metadata draft form to existing APIs; document checks, blockers, and Phase 1D.
- [ ] Phase 1C live metadata save/table readback: blocked by missing reachable HTTPS Go API URL and authenticated manager session.
- [x] Category list/create and document create/detail APIs (see docs/policy-backend-progress.md)
- [x] Phase 1B: admin listing filters and metadata PATCH
- [ ] Phase 1D: reader API integration, detail/file access and supported summaries; lifecycle remains separate work.
