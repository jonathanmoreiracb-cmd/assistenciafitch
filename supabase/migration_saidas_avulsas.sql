-- =====================================================================
-- MIGRAÇÃO: Saídas Avulsas de Estoque (Uso Interno / Aparelhos da Loja)
-- Rodar no Supabase: Dashboard > SQL Editor > New query > colar > Run
-- =====================================================================

CREATE TABLE IF NOT EXISTS public.saidas_avulsas_estoque (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  peca_estoque_id UUID NULL REFERENCES public.estoque_pecas(id) ON DELETE SET NULL,
  peca_descricao TEXT NOT NULL,
  peca_sku TEXT NULL,
  peca_qualidade TEXT NULL,
  quantidade INT NOT NULL DEFAULT 1,
  custo_unitario NUMERIC(10,2) NOT NULL DEFAULT 0.00,
  custo_total NUMERIC(10,2) GENERATED ALWAYS AS (quantidade * custo_unitario) STORED,
  motivo TEXT NOT NULL DEFAULT 'Aparelho da Loja / Vitrine',
  aparelho_referencia TEXT NULL,
  tecnico_nome TEXT NULL,
  observacoes TEXT NULL,
  status_aprovacao TEXT NOT NULL DEFAULT 'pendente',
  aprovado_por TEXT NULL,
  data_aprovacao TIMESTAMPTZ NULL,
  data_saida TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Caso a tabela já tenha sido criada antes, garante as colunas de aprovação
ALTER TABLE public.saidas_avulsas_estoque ADD COLUMN IF NOT EXISTS status_aprovacao TEXT NOT NULL DEFAULT 'pendente';
ALTER TABLE public.saidas_avulsas_estoque ADD COLUMN IF NOT EXISTS aprovado_por TEXT NULL;
ALTER TABLE public.saidas_avulsas_estoque ADD COLUMN IF NOT EXISTS data_aprovacao TIMESTAMPTZ NULL;

CREATE INDEX IF NOT EXISTS idx_saidas_avulsas_data ON public.saidas_avulsas_estoque (data_saida DESC);
CREATE INDEX IF NOT EXISTS idx_saidas_avulsas_peca ON public.saidas_avulsas_estoque (peca_estoque_id);
CREATE INDEX IF NOT EXISTS idx_saidas_avulsas_status ON public.saidas_avulsas_estoque (status_aprovacao);

ALTER TABLE public.saidas_avulsas_estoque ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Permitir tudo saidas_avulsas_estoque" ON public.saidas_avulsas_estoque;
CREATE POLICY "Permitir tudo saidas_avulsas_estoque"
  ON public.saidas_avulsas_estoque
  FOR ALL
  USING (true)
  WITH CHECK (true);

GRANT ALL ON public.saidas_avulsas_estoque TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';
