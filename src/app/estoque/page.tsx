'use client';

import React, { useEffect, useState } from 'react';
import {
  Boxes,
  PlusCircle,
  Search,
  Plus,
  RefreshCw,
  Edit,
  Trash2,
  AlertTriangle,
  Tag,
  MapPin,
  Smartphone,
  Layers,
  Clock,
  ShieldCheck,
  ExternalLink,
  Minus,
  Zap,
  RotateCcw,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { EstoqueService } from '@/lib/services/estoque-service';
import { OSService } from '@/lib/services/os-service';
import { AuthService } from '@/lib/services/auth-service';
import {
  PecaEstoque,
  TipoQualidadePeca,
  CategoriaPeca,
  MarcaPeca,
  MotivoSaidaAvulsa,
  SaidaAvulsaEstoque,
  Usuario,
  OrdemServico,
} from '@/types';
import { toast } from 'sonner';

const CATEGORIAS_LIST: { id: CategoriaPeca; label: string; icon: string }[] = [
  { id: 'Bateria', label: 'Bateria', icon: '🔋' },
  { id: 'Tela', label: 'Tela', icon: '📱' },
  { id: 'Tampa', label: 'Tampa', icon: '🚪' },
  { id: 'Face ID', label: 'Face ID', icon: '👤' },
  { id: 'Carcaça', label: 'Carcaça', icon: '🛠️' },
  { id: 'NFC', label: 'NFC', icon: '📶' },
  { id: 'Camera', label: 'Camera', icon: '📷' },
  { id: 'Conector', label: 'Conector', icon: '🔌' },
  { id: 'Sensor', label: 'Sensor', icon: '👁️' },
  { id: 'Sinal', label: 'Sinal', icon: '📡' },
  { id: 'CI carga', label: 'CI carga', icon: '⚡' },
  { id: 'Transplante', label: 'Transplante', icon: '🧬' },
  { id: 'Outros', label: 'Outros', icon: '📦' },
];

const MARCAS_LIST: MarcaPeca[] = ['Apple', 'Samsung', 'Xiaomi', 'Motorola', 'Outra'];

const MOTIVOS_SAIDA_AVULSA: { value: MotivoSaidaAvulsa; icon: string; label: string }[] = [
  { value: 'Aparelho da Loja / Vitrine', icon: '🏪', label: 'Aparelho da Loja / Vitrine' },
  { value: 'Revisão Trade-in', icon: '🔄', label: 'Revisão Trade-in' },
  { value: 'Garantia Interna', icon: '🛡️', label: 'Garantia Interna' },
  { value: 'Quebra / Teste', icon: '⚠️', label: 'Quebra / Teste' },
];

export default function EstoquePage() {
  const router = useRouter();
  const [pecas, setPecas] = useState<PecaEstoque[]>([]);
  const [ordensComPecas, setOrdensComPecas] = useState<OrdemServico[]>([]);
  const [saidasAvulsas, setSaidasAvulsas] = useState<SaidaAvulsaEstoque[]>([]);
  const [loading, setLoading] = useState(true);

  // Tab State: Inventário vs Uso Interno vs Histórico de Saídas O.S.
  const [activeMainTab, setActiveMainTab] = useState<'inventario' | 'uso_interno' | 'saidas'>('inventario');
  const [searchUsoInterno, setSearchUsoInterno] = useState('');
  const [filtroStatusUsoInterno, setFiltroStatusUsoInterno] = useState<'todos' | 'pendente' | 'aprovado' | 'rejeitado'>('todos');

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategoria, setSelectedCategoria] = useState<string>('Todas');
  const [selectedMarca, setSelectedMarca] = useState<string>('Todas');
  const [onlyLowStock, setOnlyLowStock] = useState<boolean>(false);

  // Saídas Filter State
  const [searchSaida, setSearchSaida] = useState('');
  const [filtroGarantiaSaida, setFiltroGarantiaSaida] = useState<'todas' | 'em_garantia' | 'expirada'>('todas');

  const [currentUser, setCurrentUser] = useState<Usuario | null>(() => AuthService.getCurrentUser());

  // Modal State (Cadastro & Edição)
  const [showNewModal, setShowNewModal] = useState(false);
  const [editingPeca, setEditingPeca] = useState<PecaEstoque | null>(null);

  const [formNew, setFormNew] = useState({
    descricao: '',
    codigo_sku: '',
    tipo_qualidade: 'Original' as TipoQualidadePeca,
    modelo_compativel: '',
    categoria: 'Bateria' as CategoriaPeca,
    marca: 'Apple' as MarcaPeca,
    estoque_minimo: 3,
    localizacao_gaveta: 'Bancada',
    fornecedor: 'China Parts',
    quantidade_estoque: 5,
    custo_unitario: '100.00',
    preco_venda: '250.00',
  });

  // Restock Modal State
  const [restockItem, setRestockItem] = useState<PecaEstoque | null>(null);
  const [restockQtd, setRestockQtd] = useState('5');
  const [restockCustoNovo, setRestockCustoNovo] = useState('100.00');
  const [restockPrecoVenda, setRestockPrecoVenda] = useState('250.00');

  // Baixa Rápida (Uso Interno Loja) Modal State
  const [baixaRapidaItem, setBaixaRapidaItem] = useState<PecaEstoque | null>(null);
  const [baixaRapidaQtd, setBaixaRapidaQtd] = useState(1);
  const [baixaRapidaMotivo, setBaixaRapidaMotivo] = useState<MotivoSaidaAvulsa>('Aparelho da Loja / Vitrine');
  const [baixaRapidaAparelho, setBaixaRapidaAparelho] = useState('');
  const [baixaRapidaObs, setBaixaRapidaObs] = useState('');
  const [baixaRapidaSubmitting, setBaixaRapidaSubmitting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [dataPecas, dataOrdens, dataAvulsas] = await Promise.all([
        EstoqueService.getPecas(),
        OSService.getOrdensServico(),
        EstoqueService.getSaidasAvulsas(),
      ]);
      setPecas(dataPecas);
      setOrdensComPecas(dataOrdens);
      setSaidasAvulsas(dataAvulsas);
    } catch (e) {
      toast.error('Erro ao carregar estoque.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('tab') === 'uso_interno') {
        setActiveMainTab('uso_interno');
      }
    }
    const handleAuth = () => setCurrentUser(AuthService.getCurrentUser());
    window.addEventListener('fitch_auth_changed', handleAuth);
    return () => window.removeEventListener('fitch_auth_changed', handleAuth);
  }, []);

  const handleOpenNewModal = () => {
    setEditingPeca(null);
    setFormNew({
      descricao: '',
      codigo_sku: '',
      tipo_qualidade: 'Original',
      modelo_compativel: '',
      categoria: selectedCategoria !== 'Todas' ? (selectedCategoria as CategoriaPeca) : 'Bateria',
      marca: selectedMarca !== 'Todas' ? (selectedMarca as MarcaPeca) : 'Apple',
      estoque_minimo: 3,
      localizacao_gaveta: 'Bancada',
      fornecedor: 'China Parts',
      quantidade_estoque: 5,
      custo_unitario: '100.00',
      preco_venda: '250.00',
    });
    setShowNewModal(true);
  };

  const handleOpenEditModal = (p: PecaEstoque) => {
    setEditingPeca(p);
    setFormNew({
      descricao: p.descricao,
      codigo_sku: p.codigo_sku || '',
      tipo_qualidade: p.tipo_qualidade,
      modelo_compativel: p.modelo_compativel,
      categoria: (p.categoria as CategoriaPeca) || 'Bateria',
      marca: (p.marca as MarcaPeca) || 'Apple',
      estoque_minimo: p.estoque_minimo !== undefined && p.estoque_minimo !== null ? Number(p.estoque_minimo) : 3,
      localizacao_gaveta: p.localizacao_gaveta || 'Bancada',
      fornecedor: p.fornecedor || 'China Parts',
      quantidade_estoque: p.quantidade_estoque,
      custo_unitario: p.custo_unitario.toString(),
      preco_venda: p.preco_venda.toString(),
    });
    setShowNewModal(true);
  };

  const handleOpenRestockModal = (p: PecaEstoque) => {
    setRestockItem(p);
    setRestockQtd('5');
    setRestockCustoNovo(p.custo_unitario.toString());
    setRestockPrecoVenda(p.preco_venda.toString());
  };

  const handleCadastrarOuEditarPeca = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formNew.descricao || !formNew.modelo_compativel) {
      toast.error('Preencha os campos obrigatórios (Descrição e Modelo).');
      return;
    }

    const minVal = Number(formNew.estoque_minimo);
    const estoqueMinimoClean = !isNaN(minVal) ? minVal : 3;

    try {
      if (editingPeca) {
        await EstoqueService.atualizarPeca(editingPeca.id, {
          descricao: formNew.descricao,
          codigo_sku: formNew.codigo_sku ? formNew.codigo_sku.toUpperCase() : editingPeca.codigo_sku,
          tipo_qualidade: formNew.tipo_qualidade,
          modelo_compativel: formNew.modelo_compativel,
          categoria: formNew.categoria,
          marca: formNew.marca,
          estoque_minimo: estoqueMinimoClean,
          localizacao_gaveta: formNew.localizacao_gaveta || 'Bancada',
          fornecedor: formNew.fornecedor || 'China Parts',
          quantidade_estoque: Number(formNew.quantidade_estoque) || 0,
          custo_unitario: Number(formNew.custo_unitario) || 0,
          preco_venda: Number(formNew.preco_venda) || 0,
        });
        toast.success('Peça atualizada no estoque!');
      } else {
        const nova = await EstoqueService.cadastrarPeca({
          descricao: formNew.descricao,
          codigo_sku: formNew.codigo_sku ? formNew.codigo_sku.toUpperCase() : '',
          tipo_qualidade: formNew.tipo_qualidade,
          modelo_compativel: formNew.modelo_compativel,
          categoria: formNew.categoria,
          marca: formNew.marca,
          estoque_minimo: estoqueMinimoClean,
          localizacao_gaveta: formNew.localizacao_gaveta || 'Bancada',
          fornecedor: formNew.fornecedor || 'China Parts',
          quantidade_estoque: Number(formNew.quantidade_estoque) || 0,
          custo_unitario: Number(formNew.custo_unitario) || 0,
          preco_venda: Number(formNew.preco_venda) || 0,
        });
        if (nova && nova.id.startsWith('est-')) {
          toast.warning('Peça salva nesta máquina, mas aguardando sincronização com a nuvem.');
        } else {
          toast.success('Peça cadastrada e sincronizada na nuvem com sucesso!');
        }
      }
      setShowNewModal(false);
      setEditingPeca(null);
      loadData();
    } catch (e) {
      toast.error('Erro ao salvar peça.');
    }
  };

  const handleDeletarPeca = async (id: string, desc: string) => {
    if (confirm(`Tem certeza que deseja apagar a peça "${desc}" do estoque?`)) {
      try {
        await EstoqueService.deletarPeca(id);
        toast.success('Peça removida do estoque.');
        loadData();
      } catch (e) {
        toast.error('Erro ao remover peça.');
      }
    }
  };

  const handleDarEntrada = async () => {
    if (!restockItem) return;

    const qtd = Number(restockQtd);
    if (isNaN(qtd) || qtd <= 0) {
      toast.error('Informe uma quantidade válida.');
      return;
    }

    const custoNovo = Number(restockCustoNovo);
    const precoVenda = Number(restockPrecoVenda);

    try {
      await EstoqueService.darEntradaEstoque(
        restockItem.id,
        qtd,
        isNaN(custoNovo) ? undefined : custoNovo,
        isNaN(precoVenda) ? undefined : precoVenda
      );
      toast.success(`Entrada de +${qtd} unidades registrada! Custo médio recalculado.`);
      setRestockItem(null);
      loadData();
    } catch (e) {
      toast.error('Erro ao dar entrada.');
    }
  };

  const handleOpenBaixaRapida = (peca: PecaEstoque) => {
    setBaixaRapidaItem(peca);
    setBaixaRapidaQtd(1);
    setBaixaRapidaMotivo('Aparelho da Loja / Vitrine');
    setBaixaRapidaAparelho('');
    setBaixaRapidaObs('');
  };

  const handleConfirmarBaixaRapida = async () => {
    if (!baixaRapidaItem) return;
    if (baixaRapidaQtd <= 0) {
      toast.error('Informe uma quantidade válida.');
      return;
    }
    if (baixaRapidaQtd > Number(baixaRapidaItem.quantidade_estoque || 0)) {
      toast.error('Quantidade maior do que o disponível em estoque.');
      return;
    }
    if (!baixaRapidaAparelho.trim()) {
      toast.error('Informe o aparelho / modelo e IMEI (obrigatório).');
      return;
    }
    if (!baixaRapidaObs.trim()) {
      toast.error('Descreva o serviço / motivo detalhado (obrigatório).');
      return;
    }

    const ehGerente = currentUser?.cargo === 'gerente';
    setBaixaRapidaSubmitting(true);
    try {
      const { salvoNaNuvem } = await EstoqueService.registrarSaidaAvulsa({
        peca: baixaRapidaItem,
        quantidade: baixaRapidaQtd,
        motivo: baixaRapidaMotivo,
        aparelho_referencia: baixaRapidaAparelho,
        observacoes: baixaRapidaObs,
        tecnico_nome: currentUser?.nome || 'Técnico',
        status_aprovacao: ehGerente ? 'aprovado' : 'pendente',
        aprovado_por: ehGerente ? currentUser?.nome || 'Gerente' : null,
      });
      if (!salvoNaNuvem) {
        toast.warning(`⚡ Baixa de -${baixaRapidaQtd} un aplicada! (Salvo localmente até rodar o SQL no Supabase)`);
      } else if (ehGerente) {
        toast.success(`⚡ Baixa de -${baixaRapidaQtd} un aprovada e contabilizada nos relatórios!`);
      } else {
        toast.success(`⏳ Baixa de -${baixaRapidaQtd} un enviada para aprovação do gerente!`);
      }
      setBaixaRapidaItem(null);
      loadData();
    } catch (e) {
      toast.error('Erro ao registrar baixa rápida.');
    } finally {
      setBaixaRapidaSubmitting(false);
    }
  };

  const handleAprovarSaidaAvulsa = async (saida: SaidaAvulsaEstoque) => {
    try {
      await EstoqueService.aprovarSaidaAvulsa(saida.id, currentUser?.nome || 'Gerente');
      toast.success(`✅ Baixa de "${saida.peca_descricao}" aprovada e lançada nos custos!`);
      loadData();
    } catch (e) {
      toast.error('Erro ao aprovar baixa.');
    }
  };

  const handleRejeitarSaidaAvulsa = async (saida: SaidaAvulsaEstoque) => {
    if (!confirm(`Rejeitar a baixa de ${saida.quantidade}x "${saida.peca_descricao}" feita por ${saida.tecnico_nome || 'técnico'}? A peça será devolvida ao estoque.`)) {
      return;
    }
    try {
      await EstoqueService.rejeitarSaidaAvulsa(saida, currentUser?.nome || 'Gerente');
      toast.success('Baixa rejeitada e peça devolvida ao estoque.');
      loadData();
    } catch (e) {
      toast.error('Erro ao rejeitar baixa.');
    }
  };

  const handleEstornarSaidaAvulsa = async (saida: SaidaAvulsaEstoque) => {
    if (!confirm(`Deseja estornar e excluir a saída de ${saida.quantidade}x "${saida.peca_descricao}"?`)) {
      return;
    }
    try {
      await EstoqueService.estornarSaidaAvulsa(saida);
      toast.success('Saída estornada e peça devolvida ao estoque.');
      loadData();
    } catch (e) {
      toast.error('Erro ao estornar saída.');
    }
  };

  const pendentesAprovacao = saidasAvulsas.filter((s) => (s.status_aprovacao || 'pendente') === 'pendente');
  const aprovadasUsoInterno = saidasAvulsas.filter((s) => s.status_aprovacao === 'aprovado');

  const saidasAvulsasFiltradas = saidasAvulsas.filter((s) => {
    const statusItem = s.status_aprovacao || 'pendente';
    if (filtroStatusUsoInterno !== 'todos' && statusItem !== filtroStatusUsoInterno) {
      return false;
    }
    if (!searchUsoInterno.trim()) return true;
    const q = searchUsoInterno.toLowerCase().trim();
    return (
      s.peca_descricao.toLowerCase().includes(q) ||
      (s.peca_sku || '').toLowerCase().includes(q) ||
      (s.motivo || '').toLowerCase().includes(q) ||
      (s.aparelho_referencia || '').toLowerCase().includes(q) ||
      (s.observacoes || '').toLowerCase().includes(q) ||
      (s.tecnico_nome || '').toLowerCase().includes(q)
    );
  });

  // Filtered Parts
  const pecasFiltradas = pecas.filter((p) => {
    // Text search
    const query = searchQuery.toLowerCase().trim();
    const matchText =
      !query ||
      p.descricao.toLowerCase().includes(query) ||
      (p.codigo_sku || '').toLowerCase().includes(query) ||
      p.modelo_compativel.toLowerCase().includes(query) ||
      (p.categoria || '').toLowerCase().includes(query) ||
      (p.marca || '').toLowerCase().includes(query) ||
      (p.localizacao_gaveta || '').toLowerCase().includes(query) ||
      (p.fornecedor || '').toLowerCase().includes(query);

    // Categoria filter
    const matchCategoria =
      selectedCategoria === 'Todas' || (p.categoria || 'Bateria') === selectedCategoria;

    // Marca filter
    const matchMarca =
      selectedMarca === 'Todas' || (p.marca || 'Apple') === selectedMarca;

    // Low stock filter
    const minEstoque = p.estoque_minimo !== undefined && p.estoque_minimo !== null ? Number(p.estoque_minimo) : 3;
    const isLow = minEstoque > 0 ? Number(p.quantidade_estoque) <= minEstoque : Number(p.quantidade_estoque) === 0;
    const matchLowStock = !onlyLowStock || isLow;

    return matchText && matchCategoria && matchMarca && matchLowStock;
  });

  // Analytics Metrics
  const totalItens = pecas.reduce((acc, p) => acc + Number(p.quantidade_estoque), 0);
  const pecasBaixasCount = pecas.filter((p) => {
    const minE = p.estoque_minimo !== undefined && p.estoque_minimo !== null ? Number(p.estoque_minimo) : 3;
    return minE > 0 ? Number(p.quantidade_estoque) <= minE : Number(p.quantidade_estoque) === 0;
  }).length;
  const valorTotalCusto = pecas.reduce((acc, p) => acc + p.custo_unitario * p.quantidade_estoque, 0);
  const valorTotalVenda = pecas.reduce((acc, p) => acc + p.preco_venda * p.quantidade_estoque, 0);

  // Consolidação de todas as peças que saíram nas Ordens de Serviço
  const todasSaidasPecas = ordensComPecas
    .filter((o) => o.status !== 'cancelado')
    .flatMap((o) =>
      (o.pecas || []).map((p) => {
        const dataReferencia = o.data_conclusao || o.data_baixa || o.data_entrada;
        const diasGarantia = o.garantia_dias || 90;
        const diasPassados = Math.max(
          0,
          Math.floor((Date.now() - new Date(dataReferencia).getTime()) / (1000 * 60 * 60 * 24))
        );
        const diasRestantes = Math.max(0, diasGarantia - diasPassados);
        const emGarantia = diasPassados <= diasGarantia;

        return {
          id: p.id,
          osId: o.id,
          numeroOs: o.numero_os,
          clienteNome: o.cliente?.nome || 'Cliente Balcão',
          clienteTelefone: o.cliente?.telefone || '',
          aparelho: `${o.tipo_dispositivo} ${o.modelo}`,
          imei: o.imei_ou_serial,
          pecaNome: p.descricao,
          qualidade: p.tipo_qualidade,
          quantidade: p.quantidade || 1,
          custo: Number(p.custo || 0) * (p.quantidade || 1),
          venda: Number(p.preco_venda || 0) * (p.quantidade || 1),
          ehGarantia:
            Number(p.preco_venda || 0) === 0 ||
            (p.descricao && p.descricao.toUpperCase().includes('[GARANTIA LOJA]')) ||
            o.tipo_cobertura === 'Garantia da Loja',
          dataSaida: dataReferencia,
          diasGarantia,
          diasPassados,
          diasRestantes,
          emGarantia,
          syscorVenda: o.numero_venda_syscor,
        };
      })
    );

  const saidasFiltradas = todasSaidasPecas.filter((s) => {
    if (filtroGarantiaSaida === 'em_garantia' && !s.emGarantia) return false;
    if (filtroGarantiaSaida === 'expirada' && s.emGarantia) return false;

    if (!searchSaida.trim()) return true;
    const q = searchSaida.toLowerCase().trim();
    return (
      s.pecaNome.toLowerCase().includes(q) ||
      s.aparelho.toLowerCase().includes(q) ||
      s.imei.toLowerCase().includes(q) ||
      s.clienteNome.toLowerCase().includes(q) ||
      s.numeroOs.toString().includes(q) ||
      (s.syscorVenda && s.syscorVenda.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-6 font-sans">
      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1d1d1f] tracking-tight flex items-center gap-2">
            <Boxes className="w-6 h-6 text-[#0071e3]" />
            Estoque & Catálogo de Peças
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Organização por categoria (Baterias, Telas, Tampas), marcas, gavetas e controle de reposição.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={loadData}
            className="p-2 rounded-2xl apple-card text-slate-500 hover:text-slate-900"
            title="Atualizar estoque"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={handleOpenNewModal}
            className="px-4 py-2.5 rounded-full text-xs font-bold bg-[#0071e3] hover:bg-[#0077ed] text-white shadow-sm flex items-center gap-1.5 transition-all hover:scale-[1.02]"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Cadastrar Nova Peça</span>
          </button>
        </div>
      </div>

      {/* TABS NAVEGAÇÃO: INVENTÁRIO vs USO INTERNO vs HISTÓRICO DE SAÍDAS */}
      <div className="flex items-center gap-1.5 bg-slate-100/80 p-1 rounded-full w-fit max-w-full overflow-x-auto no-scrollbar">
        <button
          onClick={() => setActiveMainTab('inventario')}
          className={`px-4 py-2 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap ${
            activeMainTab === 'inventario'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Boxes className="w-4 h-4 text-[#0071e3]" />
          Itens em Estoque ({pecas.length})
        </button>
        <button
          onClick={() => setActiveMainTab('uso_interno')}
          className={`px-4 py-2 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap ${
            activeMainTab === 'uso_interno'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Zap className="w-4 h-4 text-amber-500" />
          Uso Interno / Loja ({saidasAvulsas.length})
          {pendentesAprovacao.length > 0 && (
            <span className="ml-0.5 bg-red-500 text-white text-[10px] font-black px-2 py-0.2 rounded-full animate-pulse">
              {pendentesAprovacao.length} pendente{pendentesAprovacao.length > 1 ? 's' : ''}
            </span>
          )}
        </button>
        <button
          onClick={() => setActiveMainTab('saidas')}
          className={`px-4 py-2 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap ${
            activeMainTab === 'saidas'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Clock className="w-4 h-4 text-indigo-600" />
          Histórico de Saídas O.S. ({todasSaidasPecas.length})
        </button>
      </div>

      {/* BANNER DE PENDÊNCIAS PARA O GERENTE APROVAR */}
      {currentUser?.cargo === 'gerente' && pendentesAprovacao.length > 0 && activeMainTab !== 'uso_interno' && (
        <div className="bg-amber-50 border-2 border-amber-300 p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-2xl bg-amber-500 text-white flex items-center justify-center shrink-0 font-black text-sm">
              {pendentesAprovacao.length}
            </div>
            <div>
              <p className="text-xs sm:text-sm font-extrabold text-amber-950">
                {pendentesAprovacao.length} baixa(s) de peça para uso da loja aguardando sua aprovação
              </p>
              <p className="text-[11px] text-amber-800">
                Revise as peças utilizadas pelo técnico para confirmar ou rejeitar (devolvendo ao estoque).
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              setActiveMainTab('uso_interno');
              setFiltroStatusUsoInterno('pendente');
            }}
            className="px-4 py-2 rounded-full bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shadow-xs shrink-0 self-start sm:self-auto"
          >
            Revisar e Aprovar →
          </button>
        </div>
      )}

      {activeMainTab === 'inventario' ? (
        <>
          {/* METRIC CARDS */}
          <div
        className={`grid gap-3 sm:gap-4 ${
          currentUser?.cargo === 'gerente'
            ? 'grid-cols-1 sm:grid-cols-4'
            : 'grid-cols-1 sm:grid-cols-2'
        }`}
      >
        <div className="apple-card p-4 sm:p-5">
          <span className="text-[11px] sm:text-xs font-semibold text-slate-500 block">
            Total em Estoque
          </span>
          <p className="text-2xl sm:text-3xl font-black text-[#1d1d1f] mt-1 font-mono">
            {totalItens} <span className="text-sm font-normal text-slate-500">unidades</span>
          </p>
          <span className="text-[10px] text-slate-400">
            {pecas.length} modelos de peças ativos
          </span>
        </div>

        <div
          onClick={() => setOnlyLowStock(!onlyLowStock)}
          className={`apple-card p-4 sm:p-5 cursor-pointer transition-all ${
            onlyLowStock
              ? 'ring-2 ring-amber-500 bg-amber-50/50'
              : pecasBaixasCount > 0
              ? 'hover:border-amber-300'
              : ''
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] sm:text-xs font-semibold text-amber-800">
              ⚠️ Reposição Necessária
            </span>
            {pecasBaixasCount > 0 && (
              <span className="bg-amber-100 text-amber-800 text-[10px] font-bold px-2 py-0.5 rounded-full">
                Alerta
              </span>
            )}
          </div>
          <p className="text-2xl sm:text-3xl font-black text-amber-900 mt-1 font-mono">
            {pecasBaixasCount} <span className="text-sm font-normal text-amber-700">peças</span>
          </p>
          <span className="text-[10px] text-amber-700 font-medium">
            {onlyLowStock ? 'Clique para remover filtro de alerta' : 'Clique para filtrar peças em estoque baixo'}
          </span>
        </div>

        {currentUser?.cargo === 'gerente' && (
          <>
            <div className="apple-card p-4 sm:p-5">
              <span className="text-[11px] sm:text-xs font-semibold text-slate-500 block">
                Investimento (Custo)
              </span>
              <p className="text-xl sm:text-2xl font-bold text-slate-800 mt-1 font-mono truncate">
                R$ {valorTotalCusto.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </p>
              <span className="text-[10px] text-slate-400">Custo acumulado investido</span>
            </div>

            <div className="apple-card p-4 sm:p-5">
              <span className="text-[11px] sm:text-xs font-semibold text-slate-500 block">
                Venda Projetada (Lucro)
              </span>
              <p className="text-xl sm:text-2xl font-black text-emerald-600 mt-1 font-mono truncate">
                R$ {valorTotalVenda.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </p>
              <span className="text-[10px] text-emerald-700 font-bold">
                Margem Estimada: R$ {(valorTotalVenda - valorTotalCusto).toFixed(2)}
              </span>
            </div>
          </>
        )}
      </div>

      {/* CATEGORIES PILLS SLIDER */}
      <div className="apple-card p-3 sm:p-4 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-[#0071e3]" /> Categorias Rápida de Peças
          </span>
          <span className="text-[10px] text-slate-400 font-medium">
            {selectedCategoria === 'Todas' ? 'Exibindo Todas' : `Filtrado por: ${selectedCategoria}`}
          </span>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          <button
            onClick={() => setSelectedCategoria('Todas')}
            className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all shrink-0 ${
              selectedCategoria === 'Todas'
                ? 'bg-[#0071e3] text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
            }`}
          >
            🧩 Todas ({pecas.length})
          </button>

          {CATEGORIAS_LIST.map((cat) => {
            const count = pecas.filter((p) => (p.categoria || 'Bateria') === cat.id).length;
            const isSelected = selectedCategoria === cat.id;
            return (
              <button
                key={cat.id}
                onClick={() => setSelectedCategoria(cat.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all shrink-0 flex items-center gap-1.5 ${
                  isSelected
                    ? 'bg-[#0071e3] text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80'
                }`}
              >
                <span>{cat.icon}</span>
                <span>{cat.label}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                    isSelected ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* TABLE & SEARCH FILTERS CONTAINER */}
      <div className="apple-card p-4 sm:p-5 space-y-4">
        {/* FILTERS BAR */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pb-3 border-b border-slate-100 items-center">
          {/* Text Search */}
          <div className="relative sm:col-span-6">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Buscar por Peça, SKU, Modelo, Gaveta..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-100/80 border border-slate-200/80 rounded-full pl-9 pr-3 py-2 text-xs text-slate-900 focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#0071e3]/30"
            />
          </div>

          {/* Marca Filter */}
          <div className="sm:col-span-3">
            <select
              value={selectedMarca}
              onChange={(e) => setSelectedMarca(e.target.value)}
              className="w-full bg-slate-100/80 border border-slate-200/80 rounded-full px-3.5 py-2 text-xs text-slate-900 focus:outline-none"
            >
              <option value="Todas">🏷️ Marca: Todas</option>
              {MARCAS_LIST.map((m) => (
                <option key={m} value={m}>
                  Marca: {m}
                </option>
              ))}
            </select>
          </div>

          {/* Low Stock Toggle */}
          <div className="sm:col-span-3">
            <button
              type="button"
              onClick={() => setOnlyLowStock(!onlyLowStock)}
              className={`w-full py-2 px-3.5 rounded-full text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                onlyLowStock
                  ? 'bg-amber-500 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>{onlyLowStock ? 'Mostrando: Só Estoque Baixo' : 'Filtro: Reposição'}</span>
            </button>
          </div>
        </div>

        {/* MOBILE CARDS LIST */}
        <div className="block md:hidden space-y-3">
          {pecasFiltradas.length === 0 ? (
            <p className="py-8 text-center text-slate-400 text-xs">Nenhuma peça encontrada no filtro.</p>
          ) : (
            pecasFiltradas.map((p) => {
              const minEstoque = p.estoque_minimo !== undefined && p.estoque_minimo !== null ? Number(p.estoque_minimo) : 3;
              const isLow = minEstoque > 0 ? Number(p.quantidade_estoque) <= minEstoque : Number(p.quantidade_estoque) === 0;
              return (
                <div key={p.id} className="bg-slate-50/90 border border-slate-200/80 p-3.5 rounded-2xl space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap mb-1">
                        <span className="font-mono font-bold text-[11px] text-[#0071e3] bg-blue-50 px-2 py-0.5 rounded-full border border-blue-100">
                          {p.codigo_sku || 'SEM SKU'}
                        </span>
                        <span className="text-[10px] font-bold text-slate-700 bg-slate-200/70 px-2 py-0.5 rounded-full">
                          {p.categoria || 'Bateria'}
                        </span>
                        <span className="text-[10px] font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded-full border border-purple-100">
                          {p.marca || 'Apple'}
                        </span>
                      </div>
                      <h4 className="font-extrabold text-slate-900 text-xs mt-1">{p.descricao}</h4>
                      <p className="text-[11px] text-slate-500">
                        {p.modelo_compativel} • {p.tipo_qualidade}
                      </p>
                      {p.localizacao_gaveta && (
                        <p className="text-[10px] text-slate-600 font-semibold flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3 h-3 text-slate-400" /> {p.localizacao_gaveta}
                        </p>
                      )}
                    </div>

                    <div className="text-right shrink-0">
                      <span
                        className={`font-black px-2.5 py-1 rounded-full text-xs block font-mono ${
                          isLow ? 'bg-amber-500 text-white' : 'bg-slate-200 text-slate-900'
                        }`}
                      >
                        {p.quantidade_estoque} un
                      </span>
                      {isLow && (
                        <span className="text-[9px] font-extrabold text-amber-700 block mt-0.5">
                          ⚠️ Repor (≤{minEstoque})
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-200/60 text-xs">
                    <div>
                      <span className="text-[10px] text-slate-400 block">Preço de Venda</span>
                      <span className="font-mono font-bold text-slate-900 text-sm">
                        R$ {Number(p.preco_venda).toFixed(2)}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleOpenBaixaRapida(p)}
                        disabled={Number(p.quantidade_estoque) <= 0}
                        className="px-2.5 py-1 bg-amber-500 hover:bg-amber-600 disabled:opacity-40 text-white rounded-full font-bold text-[10px] inline-flex items-center gap-1 shadow-2xs"
                        title="Dar baixa rápida para aparelho da loja (sem O.S.)"
                      >
                        <Minus className="w-3 h-3" /> Usar Loja
                      </button>
                      <button
                        onClick={() => handleOpenRestockModal(p)}
                        className="px-3 py-1 bg-[#0071e3] text-white rounded-full font-bold text-[10px] inline-flex items-center gap-1 shadow-2xs"
                      >
                        <Plus className="w-3 h-3" /> Entrada
                      </button>
                      <button
                        onClick={() => handleOpenEditModal(p)}
                        className="p-1.5 rounded-full bg-white text-slate-600 border border-slate-200"
                        title="Editar peça"
                      >
                        <Edit className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeletarPeca(p.id, p.descricao)}
                        className="p-1.5 rounded-full bg-red-50 text-red-600 border border-red-200"
                        title="Excluir peça"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* DESKTOP TABLE */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200/80 text-slate-400 font-bold uppercase text-[10px] tracking-wider">
                <th className="py-3 px-3">SKU</th>
                <th className="py-3 px-3">Categoria / Marca</th>
                <th className="py-3 px-3">Descrição da Peça</th>
                <th className="py-3 px-3">Modelo / Qualidade</th>
                <th className="py-3 px-3">Localização (Gaveta)</th>
                <th className="py-3 px-3">Estoque</th>
                <th className="py-3 px-3">Custo Unit.</th>
                <th className="py-3 px-3">Preço Venda</th>
                <th className="py-3 px-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pecasFiltradas.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-400">
                    Nenhuma peça encontrada no filtro selecionado.
                  </td>
                </tr>
              ) : (
                pecasFiltradas.map((p) => {
                  const minEstoque = p.estoque_minimo !== undefined && p.estoque_minimo !== null ? Number(p.estoque_minimo) : 3;
                  const isLow = minEstoque > 0 ? Number(p.quantidade_estoque) <= minEstoque : Number(p.quantidade_estoque) === 0;
                  return (
                    <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-3 font-mono font-bold text-[#0071e3] whitespace-nowrap">
                        {p.codigo_sku}
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex flex-col gap-0.5">
                          <span className="font-extrabold text-[10px] text-slate-800 bg-slate-100 px-2 py-0.5 rounded-full self-start">
                            {p.categoria || 'Bateria'}
                          </span>
                          <span className="text-[10px] font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded-full border border-purple-100 self-start">
                            {p.marca || 'Apple'}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-3 font-extrabold text-slate-900">{p.descricao}</td>
                      <td className="py-3 px-3">
                        <span className="text-slate-800 font-medium block">{p.modelo_compativel}</span>
                        <span className="text-[10px] font-mono text-slate-500">{p.tipo_qualidade}</span>
                      </td>
                      <td className="py-3 px-3 text-slate-600 font-semibold">
                        <div className="flex flex-col gap-1 items-start">
                          <span className="inline-flex items-center gap-1 bg-slate-100 px-2.5 py-0.5 rounded-full text-[10px]">
                            📍 {p.localizacao_gaveta || 'Bancada'}
                          </span>
                          <span className="inline-flex items-center gap-1 bg-indigo-50 text-indigo-900 border border-indigo-200 px-2 py-0.5 rounded-full text-[10px] font-extrabold">
                            🏭 {p.fornecedor || 'China Parts'}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`font-black px-2.5 py-1 rounded-full text-xs font-mono inline-block ${
                            isLow
                              ? 'bg-amber-100 text-amber-900 border border-amber-300'
                              : 'bg-slate-100 text-slate-900'
                          }`}
                        >
                          {p.quantidade_estoque} un
                        </span>
                        {isLow && (
                          <span className="block text-[9px] font-extrabold text-amber-700 mt-0.5">
                            ⚠️ Repor (≤{minEstoque})
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 font-mono text-slate-500">
                        R$ {Number(p.custo_unitario).toFixed(2)}
                      </td>
                      <td className="py-3 px-3 font-mono font-bold text-slate-900">
                        R$ {Number(p.preco_venda).toFixed(2)}
                      </td>
                      <td className="py-3 px-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleOpenBaixaRapida(p)}
                            disabled={Number(p.quantidade_estoque) <= 0}
                            className="px-2.5 py-1 bg-amber-500/15 hover:bg-amber-500/25 disabled:opacity-40 text-amber-800 border border-amber-300/80 rounded-full font-bold text-[10px] inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                            title="Dar baixa rápida para aparelho da loja (sem precisar abrir O.S.)"
                          >
                            <Minus className="w-3 h-3" /> Usar Loja
                          </button>
                          <button
                            onClick={() => handleOpenRestockModal(p)}
                            className="px-2.5 py-1 bg-[#0071e3]/10 hover:bg-[#0071e3]/20 text-[#0071e3] rounded-full font-bold text-[10px] inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                            title="Dar entrada de lote no estoque"
                          >
                            <Plus className="w-3 h-3" /> Entrada
                          </button>
                          <button
                            onClick={() => handleOpenEditModal(p)}
                            className="p-1.5 rounded-full text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                            title="Editar dados da peça"
                          >
                            <Edit className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeletarPeca(p.id, p.descricao)}
                            className="p-1.5 rounded-full text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                            title="Excluir peça"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  ) : activeMainTab === 'uso_interno' ? (
    /* SEÇÃO: SAÍDAS AVULSAS / USO INTERNO DA LOJA (SEM O.S.) */
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        <div className="apple-card p-4 sm:p-5 border-amber-200/80 bg-amber-50/30">
          <span className="text-[11px] sm:text-xs font-semibold text-amber-800 block">
            Aguardando Aprovação do Gerente
          </span>
          <p className="text-2xl sm:text-3xl font-black text-amber-600 mt-1 font-mono">
            {pendentesAprovacao.length}{' '}
            <span className="text-sm font-normal text-amber-700">baixa(s)</span>
          </p>
          <span className="text-[10px] text-amber-700">
            {currentUser?.cargo === 'gerente'
              ? 'Clique em Aprovar ou Rejeitar na tabela abaixo'
              : 'Enviadas ao gerente para conferência'}
          </span>
        </div>

        <div className="apple-card p-4 sm:p-5">
          <span className="text-[11px] sm:text-xs font-semibold text-slate-500 block">
            Peças Aprovadas (Uso Loja)
          </span>
          <p className="text-2xl sm:text-3xl font-black text-emerald-600 mt-1 font-mono">
            {aprovadasUsoInterno.reduce((acc, s) => acc + Number(s.quantidade || 1), 0)}{' '}
            <span className="text-sm font-normal text-slate-500">un</span>
          </p>
          <span className="text-[10px] text-slate-400">
            Baixas já conferidas pela gerência
          </span>
        </div>

        {currentUser?.cargo === 'gerente' ? (
          <div className="apple-card p-4 sm:p-5">
            <span className="text-[11px] sm:text-xs font-semibold text-slate-500 block">
              Custo Aprovado (Uso Interno Loja)
            </span>
            <p className="text-2xl sm:text-3xl font-black text-red-600 mt-1 font-mono">
              R$ {aprovadasUsoInterno.reduce((acc, s) => acc + Number(s.custo_total || 0), 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
            </p>
            <span className="text-[10px] text-slate-400">
              Contabilizado nos Relatórios Financeiros
            </span>
          </div>
        ) : (
          <div className="apple-card p-4 sm:p-5 bg-slate-50 border-slate-200/80 flex flex-col justify-between">
            <div>
              <span className="text-[11px] sm:text-xs font-bold text-slate-900 block">
                ⚡ Como dar baixa rápida
              </span>
              <p className="text-[11px] text-slate-600 mt-1">
                Na aba <strong>Itens em Estoque</strong>, clique em <strong>− Usar Loja</strong>, preencha os dados obrigatórios e envie para aprovação do gerente.
              </p>
            </div>
            <button
              onClick={() => setActiveMainTab('inventario')}
              className="mt-2 self-start px-3 py-1 rounded-full bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-bold"
            >
              Ir para Estoque
            </button>
          </div>
        )}
      </div>

      <div className="apple-card p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative w-full sm:w-96">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar por peça, motivo, aparelho/IMEI, obs ou técnico..."
              value={searchUsoInterno}
              onChange={(e) => setSearchUsoInterno(e.target.value)}
              className="w-full bg-slate-100/80 border border-slate-200/80 rounded-full pl-9 pr-3.5 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
            />
          </div>

          <div className="flex items-center gap-1 bg-slate-100/80 p-1 rounded-full text-[11px] font-bold self-start sm:self-auto">
            {([
              { id: 'todos', label: `Todos (${saidasAvulsas.length})` },
              { id: 'pendente', label: `⏳ Pendentes (${pendentesAprovacao.length})` },
              { id: 'aprovado', label: `✅ Aprovados (${aprovadasUsoInterno.length})` },
              { id: 'rejeitado', label: `❌ Rejeitados (${saidasAvulsas.filter((s) => s.status_aprovacao === 'rejeitado').length})` },
            ] as const).map((f) => (
              <button
                key={f.id}
                onClick={() => setFiltroStatusUsoInterno(f.id)}
                className={`px-3 py-1.5 rounded-full transition-all whitespace-nowrap ${
                  filtroStatusUsoInterno === f.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-slate-400 font-semibold uppercase text-[10px] bg-slate-50/50">
                <th className="py-2.5 px-3">Data</th>
                <th className="py-2.5 px-3">Peça / Qtd</th>
                <th className="py-2.5 px-3">Motivo / Aparelho</th>
                <th className="py-2.5 px-3">Serviço / Observação</th>
                <th className="py-2.5 px-3">Técnico</th>
                <th className="py-2.5 px-3 text-center">Status</th>
                {currentUser?.cargo === 'gerente' && (
                  <th className="py-2.5 px-3 text-right">Custo</th>
                )}
                {currentUser?.cargo === 'gerente' && (
                  <th className="py-2.5 px-3 text-right">Aprovação</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {saidasAvulsasFiltradas.length === 0 ? (
                <tr>
                  <td colSpan={currentUser?.cargo === 'gerente' ? 8 : 6} className="py-8 text-center text-slate-400">
                    Nenhuma saída avulsa encontrada para este filtro.
                  </td>
                </tr>
              ) : (
                saidasAvulsasFiltradas.map((s) => {
                  const statusItem = s.status_aprovacao || 'pendente';
                  return (
                    <tr
                      key={s.id}
                      className={`transition-colors ${
                        statusItem === 'pendente'
                          ? 'bg-amber-50/40 hover:bg-amber-50/70'
                          : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-3 px-3 font-mono text-slate-600 whitespace-nowrap">
                        {new Date(s.data_saida).toLocaleDateString('pt-BR', {
                          day: '2-digit',
                          month: '2-digit',
                          year: 'numeric',
                        })}
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-bold text-slate-900">
                          {s.quantidade}x {s.peca_descricao}
                        </div>
                        {s.peca_sku && (
                          <div className="text-[10px] font-mono text-slate-400">{s.peca_sku}</div>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <span className="bg-amber-100 text-amber-900 border border-amber-200 text-[10px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap inline-block mb-1">
                          {s.motivo}
                        </span>
                        <div className="text-[11px] font-semibold text-slate-800">
                          📱 {s.aparelho_referencia || '—'}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-[11px] text-slate-700 max-w-[220px]">
                        {s.observacoes || <span className="text-slate-400">—</span>}
                      </td>
                      <td className="py-3 px-3 font-semibold text-slate-700 whitespace-nowrap">
                        {s.tecnico_nome || '—'}
                      </td>
                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        {statusItem === 'pendente' && (
                          <span className="bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full inline-block">
                            ⏳ Aguardando Gerente
                          </span>
                        )}
                        {statusItem === 'aprovado' && (
                          <div>
                            <span className="bg-emerald-100 text-emerald-800 border border-emerald-200 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full inline-block">
                              ✅ Aprovado
                            </span>
                            {s.aprovado_por && (
                              <span className="block text-[9px] text-slate-400 mt-0.5">
                                por {s.aprovado_por}
                              </span>
                            )}
                          </div>
                        )}
                        {statusItem === 'rejeitado' && (
                          <div>
                            <span className="bg-red-100 text-red-700 border border-red-200 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full inline-block">
                              ❌ Rejeitado
                            </span>
                            {s.aprovado_por && (
                              <span className="block text-[9px] text-slate-400 mt-0.5">
                                por {s.aprovado_por}
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      {currentUser?.cargo === 'gerente' && (
                        <td className="py-3 px-3 text-right font-mono font-bold text-red-600 whitespace-nowrap">
                          {statusItem === 'rejeitado' ? (
                            <span className="line-through text-slate-400">
                              R$ {Number(s.custo_total || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                            </span>
                          ) : (
                            <>R$ {Number(s.custo_total || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</>
                          )}
                        </td>
                      )}
                      {currentUser?.cargo === 'gerente' && (
                        <td className="py-3 px-3 text-right whitespace-nowrap">
                          {statusItem === 'pendente' ? (
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => handleAprovarSaidaAvulsa(s)}
                                className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-600 hover:bg-emerald-700 text-white inline-flex items-center gap-1 shadow-2xs"
                                title="Aprovar baixa e lançar no custo do mês"
                              >
                                <CheckCircle2 className="w-3 h-3" /> Aprovar
                              </button>
                              <button
                                onClick={() => handleRejeitarSaidaAvulsa(s)}
                                className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 inline-flex items-center gap-1"
                                title="Rejeitar baixa e devolver a peça ao estoque"
                              >
                                <XCircle className="w-3 h-3" /> Rejeitar
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => handleEstornarSaidaAvulsa(s)}
                              className="px-2.5 py-1 rounded-full text-[10px] font-bold text-slate-500 hover:text-red-600 hover:bg-red-50 border border-slate-200 inline-flex items-center gap-1 transition-colors"
                              title="Excluir registro e devolver peça ao estoque"
                            >
                              <RotateCcw className="w-3 h-3" /> Estornar
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  ) : (
    /* SEÇÃO: HISTÓRICO DE SAÍDAS & GARANTIAS */
    <div className="space-y-5">
      {/* Métricas Rápidas de Saídas */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 sm:gap-4">
        <div className="apple-card p-4 sm:p-5">
          <span className="text-[11px] sm:text-xs font-semibold text-slate-500 block">
            Total de Peças Utilizadas
          </span>
          <p className="text-2xl sm:text-3xl font-black text-indigo-600 mt-1 font-mono">
            {todasSaidasPecas.reduce((acc, s) => acc + s.quantidade, 0)} <span className="text-sm font-normal text-slate-500">un</span>
          </p>
          <span className="text-[10px] text-slate-400">
            Baixas realizadas via Ordens de Serviço
          </span>
        </div>

        <div className="apple-card p-4 sm:p-5">
          <span className="text-[11px] sm:text-xs font-semibold text-emerald-700 block">
            Em Garantia Ativa (90 dias / 3 meses)
          </span>
          <p className="text-2xl sm:text-3xl font-black text-emerald-600 mt-1 font-mono">
            {todasSaidasPecas.filter((s) => s.emGarantia).length} <span className="text-sm font-normal text-emerald-700">peças</span>
          </p>
          <span className="text-[10px] text-emerald-600 font-medium">
            Dentro do prazo de 90 dias (3 meses)
          </span>
        </div>

        <div className="apple-card p-4 sm:p-5">
          <span className="text-[11px] sm:text-xs font-semibold text-slate-500 block">
            Garantia Encerrada
          </span>
          <p className="text-2xl sm:text-3xl font-black text-slate-700 mt-1 font-mono">
            {todasSaidasPecas.filter((s) => !s.emGarantia).length} <span className="text-sm font-normal text-slate-500">peças</span>
          </p>
          <span className="text-[10px] text-slate-400">
            Mais de 90 dias (3 meses) da entrega
          </span>
        </div>

        <div className="apple-card p-4 sm:p-5">
          <span className="text-[11px] sm:text-xs font-semibold text-slate-500 block">
            Faturamento das Peças Pagas
          </span>
          <p className="text-xl sm:text-2xl font-black text-emerald-700 mt-1 font-mono">
            R$ {todasSaidasPecas.filter((s) => !s.ehGarantia).reduce((acc, s) => acc + s.venda, 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
          </p>
          <span className="text-[10px] text-amber-700 block mt-0.5 font-semibold">
            Despesa Garantias: R$ {todasSaidasPecas.filter((s) => s.ehGarantia).reduce((acc, s) => acc + s.custo, 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
          </span>
        </div>
      </div>

      {/* Filtros e Busca das Saídas */}
      <div className="apple-card p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="relative w-full sm:w-96">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar por peça, O.S., IMEI, aparelho ou cliente..."
              value={searchSaida}
              onChange={(e) => setSearchSaida(e.target.value)}
              className="w-full bg-slate-100/80 border border-slate-200/80 rounded-full pl-9 pr-3.5 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0071e3]/30"
            />
          </div>

          <div className="flex items-center gap-1.5 bg-slate-100/80 p-1 rounded-full text-xs font-semibold self-start sm:self-auto">
            <button
              onClick={() => setFiltroGarantiaSaida('todas')}
              className={`px-3 py-1.5 rounded-full transition-all ${
                filtroGarantiaSaida === 'todas'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Todas ({todasSaidasPecas.length})
            </button>
            <button
              onClick={() => setFiltroGarantiaSaida('em_garantia')}
              className={`px-3 py-1.5 rounded-full transition-all flex items-center gap-1 ${
                filtroGarantiaSaida === 'em_garantia'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-emerald-700 hover:bg-emerald-50'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Em Garantia ({todasSaidasPecas.filter((s) => s.emGarantia).length})
            </button>
            <button
              onClick={() => setFiltroGarantiaSaida('expirada')}
              className={`px-3 py-1.5 rounded-full transition-all ${
                filtroGarantiaSaida === 'expirada'
                  ? 'bg-slate-700 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Garantia Encerrada ({todasSaidasPecas.filter((s) => !s.emGarantia).length})
            </button>
          </div>
        </div>

        {/* Tabela de Saídas */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-slate-400 font-semibold uppercase text-[10px] bg-slate-50/50">
                <th className="py-2.5 px-3">Data Saída</th>
                <th className="py-2.5 px-3">O.S. / Cliente</th>
                <th className="py-2.5 px-3">Aparelho / IMEI</th>
                <th className="py-2.5 px-3">Peça Utilizada</th>
                <th className="py-2.5 px-3 text-right">Valor Venda</th>
                <th className="py-2.5 px-3 text-center">Garantia (90d / 3 meses)</th>
                <th className="py-2.5 px-3 text-right">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-sans">
              {saidasFiltradas.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    Nenhuma saída de peça encontrada para os filtros aplicados.
                  </td>
                </tr>
              ) : (
                saidasFiltradas.map((s) => {
                  const dataFormatada = s.dataSaida
                    ? new Date(s.dataSaida).toLocaleDateString('pt-BR', {
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric',
                      })
                    : 'N/A';

                  return (
                    <tr key={`${s.osId}-${s.id}`} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-3 font-mono text-slate-600 whitespace-nowrap">
                        {dataFormatada}
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-bold text-slate-900 flex items-center gap-1.5">
                          <span>O.S. #{s.numeroOs}</span>
                          {s.syscorVenda && (
                            <span className="text-[9px] font-mono bg-blue-50 text-[#0071e3] border border-blue-200 px-1.5 py-0.2 rounded">
                              Syscor #{s.syscorVenda}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate max-w-[160px]">
                          {s.clienteNome}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-semibold text-slate-900">{s.aparelho}</div>
                        <div className="text-[10px] font-mono text-slate-400">{s.imei}</div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-bold text-slate-900">{s.pecaNome}</div>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          {s.ehGarantia ? (
                            <span className="bg-amber-100 text-amber-900 border border-amber-300 text-[9px] px-2 py-0.2 rounded-full font-bold">
                              🛡️ Garantia Loja
                            </span>
                          ) : (
                            <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-[9px] px-2 py-0.2 rounded-full font-bold">
                              💰 Venda Paga
                            </span>
                          )}
                          <span className="bg-slate-100 text-slate-700 text-[10px] px-2 py-0.2 rounded-full font-mono">
                            {s.qualidade}
                          </span>
                          {s.quantidade > 1 && (
                            <span className="bg-amber-100 text-amber-800 text-[10px] px-1.5 py-0.2 rounded-full font-bold">
                              {s.quantidade}x
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right font-mono whitespace-nowrap">
                        {s.ehGarantia ? (
                          <span className="bg-amber-50 text-amber-800 border border-amber-200 px-2 py-0.5 rounded-md font-bold text-[11px]">
                            R$ 0,00 (Garantia)
                          </span>
                        ) : (
                          <span className="text-slate-900 font-bold">
                            R$ {Number(s.venda).toFixed(2)}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        {s.emGarantia ? (
                          <span className="inline-flex items-center gap-1 bg-emerald-50 border border-emerald-300 text-emerald-800 text-[10px] font-bold px-2.5 py-0.5 rounded-full">
                            <ShieldCheck className="w-3 h-3 text-emerald-600" />
                            Em Garantia ({s.diasRestantes}d de 3 meses)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 bg-slate-100 border border-slate-200 text-slate-500 text-[10px] font-medium px-2.5 py-0.5 rounded-full">
                            Expirada ({s.diasPassados} dias)
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right">
                        <button
                          onClick={() => router.push(`/os/${s.osId}`)}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0071e3] hover:underline"
                        >
                          Ver O.S. <ExternalLink className="w-3 h-3" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )}

      {/* NEW/EDIT PART MODAL */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleCadastrarOuEditarPeca}
            className="apple-card bg-white p-6 max-w-xl w-full space-y-4 shadow-2xl"
          >
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-slate-900">
                {editingPeca ? 'Editar Peça no Estoque' : 'Cadastrar Nova Peça no Estoque'}
              </h3>
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="text-slate-400 hover:text-slate-900 text-lg font-bold"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              {/* Categoria & Marca */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">Categoria *</label>
                  <select
                    value={formNew.categoria}
                    onChange={(e) =>
                      setFormNew({ ...formNew, categoria: e.target.value as CategoriaPeca })
                    }
                    className="w-full bg-slate-100/80 border border-slate-200/80 rounded-full px-3.5 py-2 text-slate-900 focus:outline-none"
                  >
                    {CATEGORIAS_LIST.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.icon} {cat.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">Marca / Fabricante *</label>
                  <select
                    value={formNew.marca}
                    onChange={(e) =>
                      setFormNew({ ...formNew, marca: e.target.value as MarcaPeca })
                    }
                    className="w-full bg-slate-100/80 border border-slate-200/80 rounded-full px-3.5 py-2 text-slate-900 focus:outline-none"
                  >
                    {MARCAS_LIST.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Descrição */}
              <div>
                <label className="block text-slate-700 font-bold mb-1">Descrição da Peça *</label>
                <input
                  type="text"
                  placeholder="Ex: Tela Completa OLED iPhone 14 Pro Max, Bateria iPhone 11"
                  value={formNew.descricao}
                  onChange={(e) => setFormNew({ ...formNew, descricao: e.target.value })}
                  className="w-full bg-slate-100/80 border border-slate-200/80 rounded-full px-3.5 py-2 text-slate-900 focus:outline-none"
                />
              </div>

              {/* SKU & Qualidade */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">Código SKU (Opcional)</label>
                  <input
                    type="text"
                    placeholder="Ex: BAT-IP11, TEL-IP14PM"
                    value={formNew.codigo_sku}
                    onChange={(e) => setFormNew({ ...formNew, codigo_sku: e.target.value })}
                    className="w-full bg-slate-100/80 border border-slate-200/80 rounded-full px-3.5 py-2 text-slate-900 font-mono uppercase focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">Qualidade / Linha</label>
                  <select
                    value={formNew.tipo_qualidade}
                    onChange={(e) =>
                      setFormNew({
                        ...formNew,
                        tipo_qualidade: e.target.value as TipoQualidadePeca,
                      })
                    }
                    className="w-full bg-slate-100/80 border border-slate-200/80 rounded-full px-3.5 py-2 text-slate-900 focus:outline-none"
                  >
                    <option value="Original">Original</option>
                    <option value="Primeira Linha">Primeira Linha</option>
                    <option value="OLED">OLED</option>
                    <option value="Incell">Incell</option>
                  </select>
                </div>
              </div>

              {/* Modelo, Localização e Fornecedor */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">Modelo Compatível *</label>
                  <input
                    type="text"
                    placeholder="Ex: iPhone 14 Pro Max"
                    value={formNew.modelo_compativel}
                    onChange={(e) =>
                      setFormNew({ ...formNew, modelo_compativel: e.target.value })
                    }
                    className="w-full bg-slate-100/80 border border-slate-200/80 rounded-full px-3.5 py-2 text-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">Localização (Gaveta)</label>
                  <input
                    type="text"
                    placeholder="Ex: Gaveta A1"
                    value={formNew.localizacao_gaveta}
                    onChange={(e) =>
                      setFormNew({ ...formNew, localizacao_gaveta: e.target.value })
                    }
                    className="w-full bg-slate-100/80 border border-slate-200/80 rounded-full px-3.5 py-2 text-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">Fornecedor / Origem</label>
                  <input
                    type="text"
                    placeholder="Ex: China Parts, SP Peças"
                    value={formNew.fornecedor}
                    onChange={(e) =>
                      setFormNew({ ...formNew, fornecedor: e.target.value })
                    }
                    className="w-full bg-slate-100/80 border border-slate-200/80 rounded-full px-3.5 py-2 text-slate-900 focus:outline-none font-semibold"
                  />
                </div>
              </div>

              {/* Quantidade, Estoque Mínimo, Custo e Venda */}
              <div className="grid grid-cols-4 gap-3 bg-slate-50 p-3 rounded-2xl border border-slate-200/80">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Qtd Inicial</label>
                  <input
                    type="number"
                    value={formNew.quantidade_estoque}
                    onChange={(e) =>
                      setFormNew({ ...formNew, quantidade_estoque: Number(e.target.value) || 0 })
                    }
                    className="w-full bg-white border border-slate-200/80 rounded-full px-3 py-1.5 text-slate-900 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-amber-700 mb-1">Alerta Mín. (un)</label>
                  <input
                    type="number"
                    min="0"
                    value={formNew.estoque_minimo}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFormNew({ ...formNew, estoque_minimo: val === '' ? 0 : Math.max(0, parseInt(val, 10) || 0) });
                    }}
                    className="w-full bg-white border border-slate-200/80 rounded-full px-3 py-1.5 text-slate-900 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Custo (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={formNew.custo_unitario}
                    onChange={(e) => setFormNew({ ...formNew, custo_unitario: e.target.value })}
                    className="w-full bg-white border border-slate-200/80 rounded-full px-3 py-1.5 text-slate-900 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-emerald-700 mb-1">Venda (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={formNew.preco_venda}
                    onChange={(e) => setFormNew({ ...formNew, preco_venda: e.target.value })}
                    className="w-full bg-white border border-emerald-300 rounded-full px-3 py-1.5 text-slate-900 font-mono font-bold"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-full"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-xs font-bold bg-[#0071e3] hover:bg-[#0077ed] text-white rounded-full shadow-sm"
              >
                Salvar Peça
              </button>
            </div>
          </form>
        </div>
      )}

      {/* RESTOCK MODAL */}
      {restockItem && (() => {
        const qtdAtual = restockItem.quantidade_estoque || 0;
        const custoAtual = restockItem.custo_unitario || 0;
        const qtdNova = Number(restockQtd) || 0;
        const custoNova = Number(restockCustoNovo) || 0;
        const qtdFinal = qtdAtual + qtdNova;

        let custoMedioRecalculado = custoAtual;
        if (qtdFinal > 0) {
          custoMedioRecalculado = (qtdAtual * custoAtual + qtdNova * custoNova) / qtdFinal;
        }

        return (
          <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="apple-card bg-white p-6 max-w-md w-full space-y-4 shadow-2xl">
              <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <PlusCircle className="w-4 h-4 text-[#0071e3]" />
                  Dar Entrada de Lote no Estoque
                </h3>
                <button
                  onClick={() => setRestockItem(null)}
                  className="text-slate-400 hover:text-slate-900 font-bold"
                >
                  ✕
                </button>
              </div>

              <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200/80 space-y-1">
                <span className="text-[10px] font-mono font-bold text-[#0071e3] uppercase block">
                  {restockItem.codigo_sku}
                </span>
                <p className="font-bold text-slate-900 text-xs">{restockItem.descricao}</p>
                <p className="text-[11px] text-slate-500">
                  Estoque Atual: <strong className="text-slate-900">{qtdAtual} un</strong> | Custo Atual: R$ {custoAtual.toFixed(2)}
                </p>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">
                    Quantidade a Adicionar (+) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={restockQtd}
                    onChange={(e) => setRestockQtd(e.target.value)}
                    className="w-full bg-slate-100/80 border border-slate-200/80 rounded-full px-3.5 py-2 text-slate-900 font-mono font-bold focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-700 font-bold mb-1">Custo Novo Lote (R$)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={restockCustoNovo}
                      onChange={(e) => setRestockCustoNovo(e.target.value)}
                      className="w-full bg-slate-100/80 border border-slate-200/80 rounded-full px-3.5 py-2 text-slate-900 font-mono focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-700 font-bold mb-1">Preço Venda (R$)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={restockPrecoVenda}
                      onChange={(e) => setRestockPrecoVenda(e.target.value)}
                      className="w-full bg-slate-100/80 border border-slate-200/80 rounded-full px-3.5 py-2 text-slate-900 font-mono font-bold focus:outline-none"
                    />
                  </div>
                </div>

                <div className="bg-blue-50 border border-blue-200/80 p-3 rounded-2xl space-y-1 text-[11px] text-blue-900">
                  <span className="font-bold block">💡 Cálculo Automático de Custo Médio:</span>
                  <p>
                    Novo Total: <strong>{qtdFinal} un</strong> • Novo Custo Médio: <strong>R$ {custoMedioRecalculado.toFixed(2)}</strong>
                  </p>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setRestockItem(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-full"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleDarEntrada}
                  className="px-5 py-2 text-xs font-bold bg-[#0071e3] hover:bg-[#0077ed] text-white rounded-full shadow-sm"
                >
                  Confirmar Entrada
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* MODAL: BAIXA RÁPIDA (USO INTERNO LOJA SEM O.S.) */}
      {baixaRapidaItem && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="apple-card bg-white p-6 max-w-md w-full space-y-4 shadow-2xl">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Zap className="w-4 h-4 text-amber-500" />
                Baixa Rápida — Uso Interno (sem O.S.)
              </h3>
              <button
                onClick={() => setBaixaRapidaItem(null)}
                className="text-slate-400 hover:text-slate-900 font-bold"
              >
                ✕
              </button>
            </div>

            <div className="bg-amber-50/70 p-3 rounded-2xl border border-amber-200/80 space-y-1">
              <span className="text-[10px] font-mono font-bold text-amber-800 uppercase block">
                {baixaRapidaItem.codigo_sku} • {baixaRapidaItem.modelo_compativel}
              </span>
              <p className="font-bold text-slate-900 text-xs">{baixaRapidaItem.descricao}</p>
              <p className="text-[11px] text-slate-600">
                Disponível: <strong className="text-slate-900">{baixaRapidaItem.quantidade_estoque} un</strong>
                {currentUser?.cargo === 'gerente' && (
                  <>
                    {' '}• Custo Unit.:{' '}
                    <strong className="text-red-700">R$ {Number(baixaRapidaItem.custo_unitario || 0).toFixed(2)}</strong>
                  </>
                )}
              </p>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 font-bold mb-1.5">
                  Motivo do Uso *
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {MOTIVOS_SAIDA_AVULSA.map((m) => (
                    <button
                      key={m.value}
                      type="button"
                      onClick={() => setBaixaRapidaMotivo(m.value)}
                      className={`p-2.5 rounded-xl border text-left text-[11px] font-bold transition-all ${
                        baixaRapidaMotivo === m.value
                          ? 'bg-amber-500 text-white border-amber-500 shadow-xs'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-amber-50'
                      }`}
                    >
                      {m.icon} {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 items-end">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">Quantidade *</label>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setBaixaRapidaQtd((q) => Math.max(1, q - 1))}
                      className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 font-bold text-slate-700"
                    >
                      −
                    </button>
                    <span className="flex-1 text-center font-mono font-black text-sm text-slate-900">
                      {baixaRapidaQtd}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setBaixaRapidaQtd((q) =>
                          Math.min(Number(baixaRapidaItem.quantidade_estoque || 1), q + 1)
                        )
                      }
                      className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 font-bold text-slate-700"
                    >
                      +
                    </button>
                  </div>
                </div>

                <div className="col-span-2">
                  <label className="block text-slate-700 font-bold mb-1">
                    Aparelho / Modelo e IMEI <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={baixaRapidaAparelho}
                    onChange={(e) => setBaixaRapidaAparelho(e.target.value)}
                    placeholder="Ex: iPhone 13 128GB • IMEI 3592..."
                    className="w-full bg-slate-100/80 border border-slate-200/80 rounded-full px-3.5 py-2 text-xs text-slate-900 focus:outline-none focus:bg-white focus:ring-2 focus:ring-amber-500/30"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  Serviço realizado / Observação <span className="text-red-500">*</span>
                </label>
                <textarea
                  rows={2}
                  required
                  value={baixaRapidaObs}
                  onChange={(e) => setBaixaRapidaObs(e.target.value)}
                  placeholder="Ex: Troca de bateria (saúde 76%) para colocar aparelho na vitrine"
                  className="w-full bg-slate-100/80 border border-slate-200/80 rounded-2xl px-3.5 py-2 text-xs text-slate-900 focus:outline-none focus:bg-white focus:ring-2 focus:ring-amber-500/30 resize-none"
                />
              </div>

              {currentUser?.cargo === 'gerente' ? (
                <div className="bg-slate-50 border border-slate-200/80 p-3 rounded-2xl flex items-center justify-between text-[11px]">
                  <span className="text-slate-600 font-semibold">Custo contabilizado (aprovação automática):</span>
                  <span className="font-mono font-black text-red-600 text-sm">
                    R$ {(Number(baixaRapidaItem.custo_unitario || 0) * baixaRapidaQtd).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </span>
                </div>
              ) : (
                <div className="bg-blue-50 border border-blue-200/80 p-3 rounded-2xl text-[11px] text-blue-900">
                  ⏳ Após confirmar, a baixa será enviada automaticamente para o <strong>Gerente aprovar</strong>.
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setBaixaRapidaItem(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-full"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={baixaRapidaSubmitting || !baixaRapidaAparelho.trim() || !baixaRapidaObs.trim()}
                onClick={handleConfirmarBaixaRapida}
                className="px-5 py-2 text-xs font-bold bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white rounded-full shadow-sm inline-flex items-center gap-1.5"
              >
                <Zap className="w-3.5 h-3.5" />
                {baixaRapidaSubmitting
                  ? 'Enviando...'
                  : currentUser?.cargo === 'gerente'
                  ? `Confirmar Baixa (−${baixaRapidaQtd} un)`
                  : `Enviar para Aprovação (−${baixaRapidaQtd} un)`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
