-- Lock down data and files to signed-in analysts. Safe to run again.
DROP POLICY IF EXISTS "Allow public read" ON public.companies;
DROP POLICY IF EXISTS "Analysts read" ON public.companies;
CREATE POLICY "Analysts read" ON public.companies FOR SELECT TO authenticated
  USING ((auth.jwt() -> 'app_metadata' ->> 'role') = 'analyst');
DROP POLICY IF EXISTS "Allow public read" ON public.documents;
DROP POLICY IF EXISTS "Analysts read" ON public.documents;
CREATE POLICY "Analysts read" ON public.documents FOR SELECT TO authenticated
  USING ((auth.jwt() -> 'app_metadata' ->> 'role') = 'analyst');
DROP POLICY IF EXISTS "Allow public read" ON public.document_sections;
DROP POLICY IF EXISTS "Analysts read" ON public.document_sections;
CREATE POLICY "Analysts read" ON public.document_sections FOR SELECT TO authenticated
  USING ((auth.jwt() -> 'app_metadata' ->> 'role') = 'analyst');
DROP POLICY IF EXISTS "Allow public read" ON public.financial_metrics;
DROP POLICY IF EXISTS "Analysts read" ON public.financial_metrics;
CREATE POLICY "Analysts read" ON public.financial_metrics FOR SELECT TO authenticated
  USING ((auth.jwt() -> 'app_metadata' ->> 'role') = 'analyst');
DROP POLICY IF EXISTS "Allow public read" ON public.competitor_benchmarks;
DROP POLICY IF EXISTS "Analysts read" ON public.competitor_benchmarks;
CREATE POLICY "Analysts read" ON public.competitor_benchmarks FOR SELECT TO authenticated
  USING ((auth.jwt() -> 'app_metadata' ->> 'role') = 'analyst');
DROP POLICY IF EXISTS "Allow public read" ON public.tone_analyses;
DROP POLICY IF EXISTS "Analysts read" ON public.tone_analyses;
CREATE POLICY "Analysts read" ON public.tone_analyses FOR SELECT TO authenticated
  USING ((auth.jwt() -> 'app_metadata' ->> 'role') = 'analyst');
DROP POLICY IF EXISTS "Allow public read" ON public.tone_embeddings;
DROP POLICY IF EXISTS "Analysts read" ON public.tone_embeddings;
CREATE POLICY "Analysts read" ON public.tone_embeddings FOR SELECT TO authenticated
  USING ((auth.jwt() -> 'app_metadata' ->> 'role') = 'analyst');
DROP POLICY IF EXISTS "Allow public read" ON public.risk_factors;
DROP POLICY IF EXISTS "Analysts read" ON public.risk_factors;
CREATE POLICY "Analysts read" ON public.risk_factors FOR SELECT TO authenticated
  USING ((auth.jwt() -> 'app_metadata' ->> 'role') = 'analyst');
DROP POLICY IF EXISTS "Allow public read" ON public.risk_embeddings;
DROP POLICY IF EXISTS "Analysts read" ON public.risk_embeddings;
CREATE POLICY "Analysts read" ON public.risk_embeddings FOR SELECT TO authenticated
  USING ((auth.jwt() -> 'app_metadata' ->> 'role') = 'analyst');
DROP POLICY IF EXISTS "Allow public read" ON public.risk_comparisons;
DROP POLICY IF EXISTS "Analysts read" ON public.risk_comparisons;
CREATE POLICY "Analysts read" ON public.risk_comparisons FOR SELECT TO authenticated
  USING ((auth.jwt() -> 'app_metadata' ->> 'role') = 'analyst');
DROP POLICY IF EXISTS "Allow public read" ON public.investment_memos;
DROP POLICY IF EXISTS "Analysts read" ON public.investment_memos;
CREATE POLICY "Analysts read" ON public.investment_memos FOR SELECT TO authenticated
  USING ((auth.jwt() -> 'app_metadata' ->> 'role') = 'analyst');
DROP POLICY IF EXISTS "Allow public read" ON public.pipeline_runs;
DROP POLICY IF EXISTS "Analysts read" ON public.pipeline_runs;
CREATE POLICY "Analysts read" ON public.pipeline_runs FOR SELECT TO authenticated
  USING ((auth.jwt() -> 'app_metadata' ->> 'role') = 'analyst');
UPDATE storage.buckets SET public = false WHERE id = 'documents';
DROP POLICY IF EXISTS "Public Access" ON storage.objects;
DROP POLICY IF EXISTS "Analysts read documents" ON storage.objects;
CREATE POLICY "Analysts read documents" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'documents' AND (auth.jwt() -> 'app_metadata' ->> 'role') = 'analyst');
