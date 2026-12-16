'use client';

import React, { useState, useMemo } from 'react';
import {
  SupplyRequisition,
  RequisitionStatus,
  RequisitionPriority,
  AppSettings,
  MaterialList,
  Partner,
  RequisitionItem,
} from '@/lib/types';
import { formatCurrency, formatDate } from '@/lib/exportUtils';
import {
  exportRequisitionPDF,
  generateRequisitionWhatsAppUrl,
  generateRequisitionEmailUrl,
} from '@/lib/requisitionExportUtils';
import {
  FileText,
  PlusCircle,
  Search,
  Filter,
  AlertTriangle,
  Clock,
  CheckCircle2,
  Send,
  Eye,
  FileDown,
  MessageSquare,
  ArrowRightCircle,
  Edit3,
  Trash2,
  Building2,
  Wrench,
  Copy,
  Check,
  Calendar,
  Layers,
  ChevronDown,
  Package,
  ClipboardList,
  ArrowRight,
  Cog,
  User,
  RotateCcw,
  PackageCheck,
  Mail,
  Share2,
  CheckCheck,
} from 'lucide-react';
import { ImportBOMListModal } from './ImportBOMListModal';
import { SplitRequisitionModal } from './SplitRequisitionModal';

interface RequisitionsViewProps {
  requisitions: SupplyRequisition[];
  lists?: MaterialList[];
  partners?: Partner[];
  settings: AppSettings;
  subTab?: 'active' | 'completed' | 'import-bom';
  onSubTabChange?: (subTab: 'active' | 'completed' | 'import-bom') => void;
  onOpenNewRequisitionModal: (initialListIds?: string | string[], mergeDuplicates?: boolean) => void;
  onEditRequisition: (requisition: SupplyRequisition) => void;
  onPreviewRequisition: (requisition: SupplyRequisition) => void;
  onDeleteRequisition: (id: string) => void;
  onUpdateStatus: (id: string, status: RequisitionStatus) => void;
  onConvertToBOM: (id: string) => void;
}

export const RequisitionsView: React.FC<RequisitionsViewProps> = ({
  requisitions,
  lists = [],
  partners = [],
  settings,
  subTab: externalSubTab,
  onSubTabChange: externalOnSubTabChange,
  onOpenNewRequisitionModal,
  onEditRequisition,
  onPreviewRequisition,
  onDeleteRequisition,
  onUpdateStatus,
  onConvertToBOM,
}) => {
  // Search & Filter States
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [selectedPriority, setSelectedPriority] = useState<string>('all');
  const [selectedSector, setSelectedSector] = useState<string>('all');

  // Internal Sub-tab if not controlled: 'active' vs 'completed' vs 'import-bom'
  const [internalSubTab, setInternalSubTab] = useState<'active' | 'completed' | 'import-bom'>('active');
  const activeSubTab = externalSubTab !== undefined ? externalSubTab : internalSubTab;
  const setActiveSubTab = (tab: 'active' | 'completed' | 'import-bom') => {
    if (externalOnSubTabChange) {
      externalOnSubTabChange(tab);
    }
    setInternalSubTab(tab);
  };

  // Modals state
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [splitModalRequisition, setSplitModalRequisition] = useState<SupplyRequisition | null>(null);

  // BOM Lists search/filter & multi-select state
  const [bomSearchTerm, setBomSearchTerm] = useState('');
  const [bomMachineFilter, setBomMachineFilter] = useState('ALL');
  const [selectedBOMIds, setSelectedBOMIds] = useState<string[]>([]);
  const [mergeBOMDuplicates, setMergeBOMDuplicates] = useState(true);

  // Feedback states
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [completionBanner, setCompletionBanner] = useState<{
    protocol: string;
    id: string;
  } | null>(null);

  // Split Requisitions: Solicitações em Aberto vs Pedidos Concluídos
  const activeRequisitions = useMemo(() => {
    return requisitions.filter((r) => r.status !== 'Concluída');
  }, [requisitions]);

  const completedRequisitions = useMemo(() => {
    return requisitions.filter((r) => r.status === 'Concluída');
  }, [requisitions]);

  // Distinct sectors
  const distinctSectors = useMemo(() => {
    const s = new Set<string>();
    requisitions.forEach((r) => {
      if (r.sector) s.add(r.sector);
    });
    return Array.from(s).sort();
  }, [requisitions]);

  // Filtered Active Requisitions (Solicitações em Aberto)
  const filteredActiveRequisitions = useMemo(() => {
    const q = searchTerm.toLowerCase().trim();

    return activeRequisitions.filter((req) => {
      if (selectedStatus !== 'all' && req.status !== selectedStatus) {
        return false;
      }
      if (selectedPriority !== 'all' && req.priority !== selectedPriority) {
        return false;
      }
      if (selectedSector !== 'all' && req.sector !== selectedSector) {
        return false;
      }

      if (q) {
        const matchProtocol = (req.protocol || '').toLowerCase().includes(q);
        const matchTitle = (req.title || '').toLowerCase().includes(q);
        const matchRequester = (req.requesterName || '').toLowerCase().includes(q);
        const matchSector = (req.sector || '').toLowerCase().includes(q);
        const matchMachine = (req.destinationMachine || '').toLowerCase().includes(q);
        const matchItems = req.items?.some(
          (it) =>
            (it.code || '').toLowerCase().includes(q) ||
            (it.description || '').toLowerCase().includes(q)
        );

        if (
          !matchProtocol &&
          !matchTitle &&
          !matchRequester &&
          !matchSector &&
          !matchMachine &&
          !matchItems
        ) {
          return false;
        }
      }

      return true;
    });
  }, [activeRequisitions, searchTerm, selectedStatus, selectedPriority, selectedSector]);

  // Filtered Completed Requisitions (Pedidos Concluídos)
  const filteredCompletedRequisitions = useMemo(() => {
    const q = searchTerm.toLowerCase().trim();

    return completedRequisitions.filter((req) => {
      if (selectedSector !== 'all' && req.sector !== selectedSector) {
        return false;
      }

      if (q) {
        const matchProtocol = (req.protocol || '').toLowerCase().includes(q);
        const matchTitle = (req.title || '').toLowerCase().includes(q);
        const matchRequester = (req.requesterName || '').toLowerCase().includes(q);
        const matchSector = (req.sector || '').toLowerCase().includes(q);
        const matchMachine = (req.destinationMachine || '').toLowerCase().includes(q);
        const matchItems = req.items?.some(
          (it) =>
            (it.code || '').toLowerCase().includes(q) ||
            (it.description || '').toLowerCase().includes(q)
        );

        if (
          !matchProtocol &&
          !matchTitle &&
          !matchRequester &&
          !matchSector &&
          !matchMachine &&
          !matchItems
        ) {
          return false;
        }
      }

      return true;
    });
  }, [completedRequisitions, searchTerm, selectedSector]);

  // Metrics
  const metrics = useMemo(() => {
    const total = requisitions.length;
    const active = activeRequisitions.length;
    const completed = completedRequisitions.length;
    const pending = activeRequisitions.filter((r) => r.status === 'Pendente').length;
    const quoting = activeRequisitions.filter((r) => r.status === 'Em Cotação').length;
    const urgent = activeRequisitions.filter((r) => r.priority === 'Urgente').length;
    const totalActiveValue = activeRequisitions.reduce(
      (acc, r) => acc + (Number(r.totalEstimatedCost) || 0),
      0
    );
    const totalCompletedValue = completedRequisitions.reduce(
      (acc, r) => acc + (Number(r.totalEstimatedCost) || 0),
      0
    );

    return { total, active, completed, pending, quoting, urgent, totalActiveValue, totalCompletedValue };
  }, [requisitions, activeRequisitions, completedRequisitions]);

  // Distinct machines for BOM lists
  const distinctBOMMachines = useMemo(() => {
    const s = new Set<string>();
    lists.forEach((l) => {
      if (l.machine) s.add(l.machine.trim());
    });
    return Array.from(s).sort();
  }, [lists]);

  // Filtered BOM Lists
  const filteredBOMLists = useMemo(() => {
    const q = bomSearchTerm.toLowerCase().trim();
    return lists.filter((l) => {
      if (bomMachineFilter !== 'ALL' && l.machine !== bomMachineFilter) {
        return false;
      }
      if (q) {
        const matchName = (l.name || '').toLowerCase().includes(q);
        const matchMachine = (l.machine || '').toLowerCase().includes(q);
        const matchClient = (l.client || '').toLowerCase().includes(q);
        const matchResp = (l.responsible || '').toLowerCase().includes(q);
        const matchNotes = (l.notes || '').toLowerCase().includes(q);
        const matchItems = l.items?.some(
          (it) =>
            (it.code || '').toLowerCase().includes(q) ||
            (it.description || '').toLowerCase().includes(q)
        );
        if (!matchName && !matchMachine && !matchClient && !matchResp && !matchNotes && !matchItems) {
          return false;
        }
      }
      return true;
    });
  }, [lists, bomSearchTerm, bomMachineFilter]);

  const validSelectedBOMIds = useMemo(() => {
    const existing = new Set(lists.map((l) => l.id));
    return selectedBOMIds.filter((id) => existing.has(id));
  }, [selectedBOMIds, lists]);

  const selectedBOMStats = useMemo(() => {
    const selectedSet = new Set(validSelectedBOMIds);
    const chosen = lists.filter((l) => selectedSet.has(l.id));
    const totalItems = chosen.reduce((acc, l) => acc + (l.items?.length || 0), 0);
    const totalCost = chosen.reduce(
      (acc, l) => acc + (l.items || []).reduce((s, it) => s + (Number(it.totalCost) || 0), 0),
      0
    );
    return { count: chosen.length, totalItems, totalCost };
  }, [validSelectedBOMIds, lists]);

  const toggleBOMSelection = (listId: string) => {
    setSelectedBOMIds((prev) =>
      prev.includes(listId) ? prev.filter((id) => id !== listId) : [...prev, listId]
    );
  };

  const handleMergeSelectedBOMs = () => {
    if (validSelectedBOMIds.length === 0) return;
    const ids = [...validSelectedBOMIds];
    setSelectedBOMIds([]);
    onOpenNewRequisitionModal(ids, mergeBOMDuplicates);
  };

  const handleCopyProtocol = (protocol: string, id: string) => {
    navigator.clipboard.writeText(protocol);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleOpenWhatsApp = (req: SupplyRequisition) => {
    const url = generateRequisitionWhatsAppUrl(req, settings);
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleOpenEmail = (req: SupplyRequisition) => {
    const url = generateRequisitionEmailUrl(req, settings);
    window.location.href = url;
  };

  // Mark requisition as completed
  const handleMarkAsCompleted = (req: SupplyRequisition) => {
    onUpdateStatus(req.id, 'Concluída');
    setCompletionBanner({ protocol: req.protocol, id: req.id });
    setTimeout(() => setCompletionBanner(null), 6000);
  };

  // Reopen completed order back to pending
  const handleReopenOrder = (req: SupplyRequisition) => {
    onUpdateStatus(req.id, 'Pendente');
  };

  return (
    <div className="space-y-6 pb-12 w-full max-w-full">
      {/* Top Banner / Hero Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-cyan-500/40 bg-cyan-500/10 text-cyan-400">
              <FileText className="h-4 w-4" />
            </span>
            <span className="text-xs font-bold uppercase tracking-wider text-cyan-400">
              Almoxarifado & Compras
            </span>
          </div>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-zinc-100 sm:text-3xl">
            Solicitação de Insumos
          </h1>
          <p className="mt-0.5 text-xs text-zinc-400 sm:text-sm">
            Requisições internas de materiais, reposição para bancada, cotações com fornecedores e controle de pedidos concluídos.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            id="btn-import-bom-requisitions"
            onClick={() => setIsImportModalOpen(true)}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-500/40 bg-zinc-900 px-3.5 py-2 sm:py-2.5 text-xs sm:text-sm font-bold text-amber-300 shadow-md transition hover:bg-zinc-800 hover:text-amber-200 active:scale-95 cursor-pointer shrink-0"
            title="Abrir seletor de listas de materiais prontas para transformar em solicitação"
          >
            <Package className="h-4 w-4 text-amber-400" />
            <span>Importar de Lista Pronta</span>
            <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[11px] font-bold text-amber-300 font-mono">
              {lists.length}
            </span>
          </button>

          <button
            id="btn-new-requisition"
            onClick={() => onOpenNewRequisitionModal()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-cyan-400 px-4 py-2 sm:py-2.5 text-xs sm:text-sm font-bold text-zinc-950 shadow-lg shadow-cyan-950/50 transition-all hover:brightness-110 active:scale-95 cursor-pointer shrink-0"
          >
            <PlusCircle className="h-5 w-5" />
            <span>Nova Solicitação de Insumos</span>
          </button>
        </div>
      </div>

      {/* Completion Banner Feedback */}
      {completionBanner && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-emerald-500/40 bg-emerald-950/40 p-4 text-emerald-200 shadow-lg shadow-emerald-950/30 animate-in fade-in slide-in-from-top-2">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs sm:text-sm font-bold text-white">
                Solicitação <span className="font-mono text-emerald-400">{completionBanner.protocol}</span> concluída com sucesso!
              </div>
              <div className="text-xs text-emerald-300/80">
                O pedido foi finalizado e transferido automaticamente para a aba de <strong>Pedidos Concluídos</strong>.
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setActiveSubTab('completed')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold px-3.5 py-1.5 text-xs transition shadow cursor-pointer"
            >
              <span>Ver em Pedidos Concluídos</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setCompletionBanner(null)}
              className="rounded-lg p-1.5 text-emerald-400/80 hover:text-emerald-200 hover:bg-emerald-900/40 transition"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Main Sub Tabs Switcher */}
      <div className="flex flex-wrap items-center gap-2 border-b border-zinc-800 pb-2">
        {/* SubTab 1: Solicitações em Aberto */}
        <button
          type="button"
          id="subtab-view-active"
          onClick={() => setActiveSubTab('active')}
          className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition-all cursor-pointer ${
            activeSubTab === 'active'
              ? 'bg-cyan-500 text-zinc-950 shadow-md shadow-cyan-950/40'
              : 'bg-zinc-900 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200'
          }`}
        >
          <FileText className="h-4 w-4" />
          <span>Solicitações em Aberto</span>
          <span
            className={`rounded-full px-2 py-0.5 text-xs font-mono font-bold ${
              activeSubTab === 'active'
                ? 'bg-zinc-950/20 text-zinc-950'
                : 'bg-zinc-800 text-zinc-300'
            }`}
          >
            {activeRequisitions.length}
          </span>
        </button>

        {/* SubTab 2: Pedidos Concluídos */}
        <button
          type="button"
          id="subtab-view-completed"
          onClick={() => setActiveSubTab('completed')}
          className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition-all cursor-pointer ${
            activeSubTab === 'completed'
              ? 'bg-emerald-500 text-zinc-950 shadow-md shadow-emerald-950/40'
              : 'bg-zinc-900 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200'
          }`}
        >
          <CheckCircle2 className="h-4 w-4" />
          <span>Pedidos Concluídos</span>
          <span
            className={`rounded-full px-2 py-0.5 text-xs font-mono font-bold ${
              activeSubTab === 'completed'
                ? 'bg-zinc-950/20 text-zinc-950'
                : 'bg-zinc-800 text-zinc-300'
            }`}
          >
            {completedRequisitions.length}
          </span>
        </button>

        {/* SubTab 3: Importar de Lista Pronta */}
        <button
          type="button"
          id="subtab-view-import-bom"
          onClick={() => setActiveSubTab('import-bom')}
          className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition-all cursor-pointer ${
            activeSubTab === 'import-bom'
              ? 'bg-amber-500 text-zinc-950 shadow-md shadow-amber-950/40'
              : 'bg-zinc-900 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200'
          }`}
        >
          <Package className="h-4 w-4" />
          <span>Importar de Lista Pronta (BOM)</span>
          <span
            className={`rounded-full px-2 py-0.5 text-xs font-mono font-bold ${
              activeSubTab === 'import-bom'
                ? 'bg-zinc-950/20 text-zinc-950'
                : 'bg-zinc-800 text-zinc-300'
            }`}
          >
            {lists.length}
          </span>
        </button>
      </div>

      {/* ========================================================================= */}
      {/* VIEW 1: SOLICITAÇÕES EM ABERTO (ACTIVE REQUISITIONS ONLY)                 */}
      {/* ========================================================================= */}
      {activeSubTab === 'active' && (
        <div className="space-y-5 animate-in fade-in duration-200">
          {/* KPI / Metrics Row */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {/* Total Em Aberto */}
            <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/60 p-3.5 backdrop-blur-sm">
              <div className="text-[11px] font-semibold text-zinc-400">Solicitações em Aberto</div>
              <div className="mt-1 font-mono text-2xl font-black text-cyan-400">
                {metrics.active}
              </div>
            </div>

            {/* Pendentes */}
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 backdrop-blur-sm">
              <div className="flex items-center justify-between text-[11px] font-semibold text-amber-300">
                <span>Pendentes</span>
                <Clock className="h-3.5 w-3.5" />
              </div>
              <div className="mt-1 font-mono text-2xl font-black text-amber-400">
                {metrics.pending}
              </div>
            </div>

            {/* Em Cotação */}
            <div className="rounded-xl border border-sky-500/30 bg-sky-500/10 p-3.5 backdrop-blur-sm">
              <div className="flex items-center justify-between text-[11px] font-semibold text-sky-300">
                <span>Em Cotação</span>
                <Building2 className="h-3.5 w-3.5" />
              </div>
              <div className="mt-1 font-mono text-2xl font-black text-sky-400">
                {metrics.quoting}
              </div>
            </div>

            {/* Urgentes */}
            <div
              className={`rounded-xl p-3.5 backdrop-blur-sm border ${
                metrics.urgent > 0
                  ? 'border-rose-500/50 bg-rose-500/15 shadow-sm shadow-rose-950/50 animate-pulse'
                  : 'border-zinc-800/80 bg-zinc-900/60'
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-semibold text-rose-300">
                <span>Urgentes</span>
                <AlertTriangle className="h-3.5 w-3.5 text-rose-400" />
              </div>
              <div className="mt-1 font-mono text-2xl font-black text-rose-400">
                {metrics.urgent}
              </div>
            </div>

            {/* Total Estimado */}
            <div className="col-span-2 sm:col-span-1 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 backdrop-blur-sm">
              <div className="text-[11px] font-semibold text-emerald-300">Custo Total Estimado</div>
              <div className="mt-1 font-mono text-lg font-black text-emerald-400 truncate">
                {formatCurrency(metrics.totalActiveValue, settings.currencySymbol)}
              </div>
            </div>
          </div>

          {/* Filters & Search Toolbar */}
          <div className="flex flex-col gap-3 rounded-2xl border border-zinc-800/80 bg-zinc-900/70 p-4 backdrop-blur-md sm:flex-row sm:items-center sm:justify-between">
            {/* Search Input */}
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-zinc-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Pesquisar por protocolo (REQ-...), solicitante, máquina, setor ou insumo..."
                className="w-full rounded-xl border border-zinc-700/80 bg-zinc-950/80 py-2 pl-10 pr-4 text-xs sm:text-sm text-zinc-100 placeholder-zinc-500 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
              />
            </div>

            {/* Dropdown Filters */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {/* Status Filter */}
              <div className="flex items-center gap-1.5 rounded-xl border border-zinc-700/80 bg-zinc-950/80 px-2.5 py-1.5">
                <Filter className="h-3.5 w-3.5 text-zinc-400" />
                <select
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value)}
                  className="bg-transparent text-zinc-200 focus:outline-none cursor-pointer"
                >
                  <option value="all" className="bg-zinc-900">Todos os Status</option>
                  <option value="Pendente" className="bg-zinc-900">Pendente</option>
                  <option value="Em Cotação" className="bg-zinc-900">Em Cotação</option>
                  <option value="Aprovada" className="bg-zinc-900">Aprovada</option>
                  <option value="Cancelada" className="bg-zinc-900">Cancelada</option>
                </select>
              </div>

              {/* Priority Filter */}
              <div className="flex items-center gap-1.5 rounded-xl border border-zinc-700/80 bg-zinc-950/80 px-2.5 py-1.5">
                <AlertTriangle className="h-3.5 w-3.5 text-zinc-400" />
                <select
                  value={selectedPriority}
                  onChange={(e) => setSelectedPriority(e.target.value)}
                  className="bg-transparent text-zinc-200 focus:outline-none cursor-pointer"
                >
                  <option value="all" className="bg-zinc-900">Todas Prioridades</option>
                  <option value="Urgente" className="bg-zinc-900 text-rose-400">Urgente</option>
                  <option value="Alta" className="bg-zinc-900 text-amber-400">Alta</option>
                  <option value="Normal" className="bg-zinc-900">Normal</option>
                  <option value="Baixa" className="bg-zinc-900">Baixa</option>
                </select>
              </div>

              {/* Sector Filter */}
              {distinctSectors.length > 0 && (
                <div className="flex items-center gap-1.5 rounded-xl border border-zinc-700/80 bg-zinc-950/80 px-2.5 py-1.5">
                  <Building2 className="h-3.5 w-3.5 text-zinc-400" />
                  <select
                    value={selectedSector}
                    onChange={(e) => setSelectedSector(e.target.value)}
                    className="bg-transparent text-zinc-200 focus:outline-none cursor-pointer"
                  >
                    <option value="all" className="bg-zinc-900">Todos os Setores</option>
                    {distinctSectors.map((sec) => (
                      <option key={sec} value={sec} className="bg-zinc-900">
                        {sec}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Clear Filters button */}
              {(searchTerm || selectedStatus !== 'all' || selectedPriority !== 'all' || selectedSector !== 'all') && (
                <button
                  onClick={() => {
                    setSearchTerm('');
                    setSelectedStatus('all');
                    setSelectedPriority('all');
                    setSelectedSector('all');
                  }}
                  className="rounded-lg border border-zinc-700 px-2.5 py-1.5 text-xs text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
                >
                  Limpar
                </button>
              )}
            </div>
          </div>

          {/* Active Requisitions Grid */}
          {filteredActiveRequisitions.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/30 p-12 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-zinc-700 bg-zinc-800/80 text-zinc-400 mb-4">
                <FileText className="h-7 w-7" />
              </div>
              <h3 className="text-base font-bold text-zinc-200">
                Nenhuma solicitação em aberto encontrada
              </h3>
              <p className="mt-1 max-w-md text-xs text-zinc-400 sm:text-sm">
                {activeRequisitions.length === 0
                  ? 'Todas as solicitações foram concluídas ou você ainda não criou nenhuma requisição interna.'
                  : 'Nenhum resultado corresponde aos filtros aplicados.'}
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                {completedRequisitions.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveSubTab('completed')}
                    className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-zinc-900 px-4 py-2.5 text-xs font-bold text-emerald-300 transition-all hover:bg-zinc-800 cursor-pointer"
                  >
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    <span>Ver Pedidos Concluídos ({completedRequisitions.length})</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsImportModalOpen(true)}
                  className="inline-flex items-center gap-2 rounded-xl border border-amber-500/40 bg-zinc-900 px-4 py-2.5 text-xs font-bold text-amber-300 transition-all hover:bg-zinc-800 cursor-pointer"
                >
                  <Package className="h-4 w-4 text-amber-400" />
                  <span>Importar de Lista Pronta ({lists.length})</span>
                </button>
                <button
                  onClick={() => onOpenNewRequisitionModal()}
                  className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-4 py-2.5 text-xs font-bold text-zinc-950 transition-all hover:bg-cyan-400 cursor-pointer"
                >
                  <PlusCircle className="h-4 w-4" />
                  <span>Criar Solicitação de Insumos</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              {filteredActiveRequisitions.map((req: SupplyRequisition) => {
                const isUrgent = req.priority === 'Urgente';
                const isHigh = req.priority === 'Alta';

                return (
                  <div
                    key={req.id}
                    className={`relative flex flex-col justify-between rounded-2xl border bg-zinc-900/90 p-5 shadow-lg transition-all hover:border-zinc-700 ${
                      isUrgent
                        ? 'border-rose-500/40 shadow-rose-950/20'
                        : isHigh
                        ? 'border-amber-500/40 shadow-amber-950/20'
                        : 'border-zinc-800 shadow-black/40'
                    }`}
                  >
                    <div>
                      {/* Top Line: Protocol, Urgency & Status selector */}
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800/80 pb-3">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleCopyProtocol(req.protocol, req.id)}
                            className="inline-flex items-center gap-1.5 font-mono text-xs font-black text-cyan-400 hover:text-cyan-300 transition-colors cursor-pointer"
                            title="Copiar número do protocolo"
                          >
                            <span>{req.protocol}</span>
                            {copiedId === req.id ? (
                              <Check className="h-3 w-3 text-emerald-400" />
                            ) : (
                              <Copy className="h-3 w-3 text-zinc-500" />
                            )}
                          </button>

                          {/* Priority pill */}
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              isUrgent
                                ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40 animate-pulse'
                                : isHigh
                                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                                : 'bg-zinc-800 text-zinc-300'
                            }`}
                          >
                            {req.priority.toUpperCase()}
                          </span>
                        </div>

                        {/* Inline Status Dropdown */}
                        <div className="relative">
                          <select
                            value={req.status}
                            onChange={(e) => onUpdateStatus(req.id, e.target.value as RequisitionStatus)}
                            className={`rounded-lg border px-2.5 py-1 text-xs font-bold focus:outline-none cursor-pointer ${
                              req.status === 'Aprovada'
                                ? 'border-emerald-500/40 bg-emerald-950/40 text-emerald-300'
                                : req.status === 'Em Cotação'
                                ? 'border-sky-500/40 bg-sky-950/40 text-sky-300'
                                : req.status === 'Cancelada'
                                ? 'border-rose-500/40 bg-rose-950/40 text-rose-300'
                                : 'border-amber-500/40 bg-amber-950/40 text-amber-300'
                            }`}
                          >
                            <option value="Pendente">Pendente</option>
                            <option value="Em Cotação">Em Cotação</option>
                            <option value="Aprovada">Aprovada</option>
                            <option value="Cancelada">Cancelada</option>
                          </select>
                        </div>
                      </div>

                      {/* Title & Metadata */}
                      <div className="mt-3">
                        <h3 className="text-base font-bold text-zinc-100 line-clamp-1">
                          {req.title}
                        </h3>

                        {/* Metadata Grid */}
                        <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs text-zinc-400">
                          <div>
                            <span className="text-zinc-500">Solicitante:</span>{' '}
                            <strong className="text-zinc-200">{req.requesterName}</strong>
                          </div>
                          <div>
                            <span className="text-zinc-500">Setor:</span>{' '}
                            <span className="text-zinc-300">{req.sector}</span>
                          </div>
                          {req.destinationMachine && (
                            <div className="col-span-2">
                              <span className="text-zinc-500">Destino/Máquina:</span>{' '}
                              <span className="text-zinc-300">{req.destinationMachine}</span>
                            </div>
                          )}
                          <div>
                            <span className="text-zinc-500">Solicitado em:</span>{' '}
                            <span className="text-zinc-300">{formatDate(req.requestDate)}</span>
                          </div>
                          {req.neededByDate && (
                            <div>
                              <span className="text-zinc-500">Data Limite:</span>{' '}
                              <strong className="text-cyan-400">{formatDate(req.neededByDate)}</strong>
                            </div>
                          )}
                        </div>

                        {/* Justification snippet if available */}
                        {req.justification && (
                          <p className="mt-2.5 rounded-lg bg-zinc-950/60 p-2 text-xs italic text-zinc-400 line-clamp-2">
                            &ldquo;{req.justification}&rdquo;
                          </p>
                        )}
                      </div>

                      {/* Items Preview */}
                      <div className="mt-4 rounded-xl border border-zinc-800/80 bg-zinc-950/80 p-3 text-xs">
                        <div className="flex items-center justify-between text-[11px] font-semibold text-zinc-400 mb-2">
                          <span>Insumos ({req.items?.length || 0})</span>
                          <span className="text-emerald-400 font-bold">
                            Est.: {formatCurrency(req.totalEstimatedCost, settings.currencySymbol)}
                          </span>
                        </div>

                        <div className="space-y-1">
                          {(req.items || []).slice(0, 3).map((it: RequisitionItem, idx: number) => (
                            <div
                              key={it.id || idx}
                              className="flex items-center justify-between text-zinc-300"
                            >
                              <span className="truncate pr-2 font-mono text-[11px]">
                                <strong className="text-cyan-400">{it.code}</strong> - {it.description}
                              </span>
                              <span className="shrink-0 font-semibold text-zinc-400">
                                {it.quantity} {it.unit}
                              </span>
                            </div>
                          ))}
                          {(req.items?.length || 0) > 3 && (
                            <div className="text-[11px] font-bold text-zinc-500 pt-1">
                              + {(req.items?.length || 0) - 3} outro(s) insumo(s)...
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Card Actions Footer */}
                    <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800/80 pt-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {/* PRIMARY BUTTON: CONCLUÍDO (Moves to completed orders!) */}
                        <button
                          type="button"
                          id={`btn-complete-req-${req.id}`}
                          onClick={() => handleMarkAsCompleted(req)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/50 bg-emerald-500/15 hover:bg-emerald-500 hover:text-zinc-950 px-3 py-1.5 text-xs font-bold text-emerald-300 transition-all shadow-sm active:scale-95 cursor-pointer"
                          title="Marcar pedido como concluído (arquivar na aba de Pedidos Concluídos)"
                        >
                          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                          <span>Concluído</span>
                        </button>

                        {/* Split / Separate by Supplier Button */}
                        <button
                          type="button"
                          id={`btn-split-req-${req.id}`}
                          onClick={() => setSplitModalRequisition(req)}
                          className="inline-flex items-center gap-1 rounded-xl border border-purple-500/40 bg-purple-500/10 hover:bg-purple-500/20 px-2.5 py-1.5 text-xs font-bold text-purple-300 transition-colors cursor-pointer"
                          title="Dividir insumos para enviar cotação a fornecedores diferentes"
                        >
                          <Share2 className="h-3.5 w-3.5" />
                          <span className="hidden sm:inline">Dividir Fornecedores</span>
                        </button>

                        {/* View Preview */}
                        <button
                          type="button"
                          onClick={() => onPreviewRequisition(req)}
                          className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-800 px-2.5 py-1.5 text-xs font-semibold text-zinc-300 transition-colors hover:border-cyan-500/50 hover:bg-zinc-700 cursor-pointer"
                          title="Visualizar e Imprimir"
                        >
                          <Eye className="h-3.5 w-3.5 text-cyan-400" />
                          <span>Ver</span>
                        </button>

                        {/* PDF */}
                        <button
                          type="button"
                          onClick={() => exportRequisitionPDF(req, settings)}
                          className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-800 px-2.5 py-1.5 text-xs font-semibold text-zinc-300 transition-colors hover:border-cyan-500/50 hover:bg-zinc-700 cursor-pointer"
                          title="Baixar PDF Oficial"
                        >
                          <FileDown className="h-3.5 w-3.5 text-cyan-400" />
                          <span>PDF</span>
                        </button>

                        {/* WhatsApp */}
                        <button
                          type="button"
                          onClick={() => handleOpenWhatsApp(req)}
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-semibold text-emerald-300 transition-colors hover:bg-emerald-500/20 cursor-pointer"
                          title="Compartilhar pelo WhatsApp"
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                          <span className="hidden sm:inline">WhatsApp</span>
                        </button>

                        {/* Email */}
                        <button
                          type="button"
                          onClick={() => handleOpenEmail(req)}
                          className="inline-flex items-center gap-1 rounded-lg border border-sky-500/40 bg-sky-500/10 px-2.5 py-1.5 text-xs font-semibold text-sky-300 transition-colors hover:bg-sky-500/20 cursor-pointer"
                          title="Enviar por E-mail"
                        >
                          <Mail className="h-3.5 w-3.5" />
                          <span className="hidden sm:inline">E-mail</span>
                        </button>

                        {/* Convert to BOM */}
                        <button
                          type="button"
                          onClick={() => onConvertToBOM(req.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-purple-500/40 bg-purple-500/10 px-2.5 py-1.5 text-xs font-semibold text-purple-300 transition-colors hover:bg-purple-500/20 cursor-pointer"
                          title="Transformar esta requisição em uma Lista de Materiais (BOM)"
                        >
                          <ArrowRightCircle className="h-3.5 w-3.5" />
                          <span className="hidden sm:inline">Virar BOM</span>
                        </button>
                      </div>

                      <div className="flex items-center gap-1">
                        {/* Edit */}
                        <button
                          type="button"
                          onClick={() => onEditRequisition(req)}
                          className="rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-200 cursor-pointer"
                          title="Editar requisição"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>

                        {/* Delete */}
                        {deleteConfirmId === req.id ? (
                          <div className="flex items-center gap-1.5 rounded-lg bg-rose-950/60 p-1 border border-rose-500/40 animate-in fade-in">
                            <span className="text-[10px] text-rose-300 font-semibold px-1">Excluir?</span>
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteRequisition(req.id);
                                setDeleteConfirmId(null);
                              }}
                              className="rounded bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white hover:bg-rose-500 cursor-pointer"
                            >
                              Sim
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteConfirmId(null)}
                              className="rounded bg-zinc-800 px-2 py-0.5 text-[10px] text-zinc-300 hover:bg-zinc-700 cursor-pointer"
                            >
                              Não
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setDeleteConfirmId(req.id)}
                            className="rounded-lg p-1.5 text-zinc-500 transition-colors hover:bg-rose-500/20 hover:text-rose-400 cursor-pointer"
                            title="Excluir requisição"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* VIEW 2: ABA DE PEDIDOS CONCLUÍDOS                                         */}
      {/* ========================================================================= */}
      {activeSubTab === 'completed' && (
        <div className="space-y-5 animate-in fade-in duration-200">
          {/* Completed Header Banner */}
          <div className="rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-emerald-950/20 via-zinc-900 to-zinc-900 p-5 shadow-lg">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-400 shadow-inner">
                  <CheckCheck className="h-6 w-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base sm:text-lg font-bold text-zinc-100">
                      Pedidos Concluídos
                    </h2>
                    <span className="rounded-full border border-emerald-500/30 bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300 font-mono">
                      {completedRequisitions.length} {completedRequisitions.length === 1 ? 'pedido concluído' : 'pedidos concluídos'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-zinc-400">
                    Histórico consolidado de requisições e pedidos de insumos atendidos, entregues ou finalizados.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveSubTab('active')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 px-3.5 py-2 text-xs font-bold transition shadow-sm cursor-pointer"
                >
                  <ArrowRight className="h-3.5 w-3.5 rotate-180" />
                  <span>Voltar para Solicitações em Aberto</span>
                </button>
              </div>
            </div>
          </div>

          {/* Completed KPIs */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-3.5">
              <div className="text-[11px] font-semibold text-emerald-300">Total Pedidos Concluídos</div>
              <div className="mt-1 font-mono text-2xl font-black text-emerald-400">
                {metrics.completed}
              </div>
            </div>

            <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/60 p-3.5">
              <div className="text-[11px] font-semibold text-zinc-400">Valor Total Atendido</div>
              <div className="mt-1 font-mono text-xl sm:text-2xl font-black text-zinc-100 truncate">
                {formatCurrency(metrics.totalCompletedValue, settings.currencySymbol)}
              </div>
            </div>

            <div className="col-span-2 sm:col-span-1 rounded-xl border border-zinc-800/80 bg-zinc-900/60 p-3.5">
              <div className="text-[11px] font-semibold text-zinc-400">Total Geral do Sistema</div>
              <div className="mt-1 font-mono text-2xl font-black text-zinc-300">
                {metrics.total}
              </div>
            </div>
          </div>

          {/* Search Toolbar for Completed Orders */}
          <div className="flex flex-col gap-3 rounded-2xl border border-zinc-800/80 bg-zinc-900/70 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-zinc-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Pesquisar pedidos concluídos por protocolo, solicitante, máquina ou insumo..."
                className="w-full rounded-xl border border-zinc-700/80 bg-zinc-950/80 py-2 pl-10 pr-4 text-xs sm:text-sm text-zinc-100 placeholder-zinc-500 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </div>

            {distinctSectors.length > 0 && (
              <div className="flex items-center gap-1.5 rounded-xl border border-zinc-700/80 bg-zinc-950/80 px-2.5 py-1.5 text-xs">
                <Building2 className="h-3.5 w-3.5 text-zinc-400" />
                <select
                  value={selectedSector}
                  onChange={(e) => setSelectedSector(e.target.value)}
                  className="bg-transparent text-zinc-200 focus:outline-none cursor-pointer"
                >
                  <option value="all" className="bg-zinc-900">Todos os Setores</option>
                  {distinctSectors.map((sec) => (
                    <option key={sec} value={sec} className="bg-zinc-900">
                      {sec}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Completed Requisitions Cards Grid */}
          {filteredCompletedRequisitions.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/30 p-12 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-zinc-700 bg-zinc-800/80 text-zinc-400 mb-4">
                <CheckCircle2 className="h-7 w-7 text-emerald-400" />
              </div>
              <h3 className="text-base font-bold text-zinc-200">
                Nenhum pedido concluído no momento
              </h3>
              <p className="mt-1 max-w-md text-xs text-zinc-400 sm:text-sm">
                Na aba de solicitações em aberto, clique no botão verde <strong>&quot;Concluído&quot;</strong> em qualquer solicitação atendida para arquivá-la aqui.
              </p>
              <div className="mt-5">
                <button
                  type="button"
                  onClick={() => setActiveSubTab('active')}
                  className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-4 py-2.5 text-xs font-bold text-zinc-950 transition-all hover:bg-cyan-400 cursor-pointer"
                >
                  <FileText className="h-4 w-4" />
                  <span>Ir para Solicitações em Aberto</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              {filteredCompletedRequisitions.map((req: SupplyRequisition) => (
                <div
                  key={req.id}
                  className="relative flex flex-col justify-between rounded-2xl border border-emerald-500/30 bg-zinc-900/90 p-5 shadow-lg shadow-emerald-950/10 transition-all hover:border-emerald-500/50"
                >
                  <div>
                    {/* Top Row: Protocol & Concluído Badge */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800/80 pb-3">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleCopyProtocol(req.protocol, req.id)}
                          className="inline-flex items-center gap-1.5 font-mono text-xs font-black text-emerald-400 hover:text-emerald-300 transition cursor-pointer"
                          title="Copiar número do protocolo"
                        >
                          <span>{req.protocol}</span>
                          {copiedId === req.id ? (
                            <Check className="h-3 w-3 text-emerald-400" />
                          ) : (
                            <Copy className="h-3 w-3 text-zinc-500" />
                          )}
                        </button>

                        <span className="rounded-full border border-emerald-500/40 bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300 flex items-center gap-1">
                          <Check className="h-3 w-3" />
                          PEDIDO CONCLUÍDO
                        </span>
                      </div>

                      <span className="text-[11px] text-zinc-500 font-mono">
                        {formatDate(req.requestDate)}
                      </span>
                    </div>

                    {/* Title & Metadata */}
                    <div className="mt-3">
                      <h3 className="text-base font-bold text-zinc-100 line-clamp-1">
                        {req.title}
                      </h3>

                      <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs text-zinc-400">
                        <div>
                          <span className="text-zinc-500">Solicitante:</span>{' '}
                          <strong className="text-zinc-200">{req.requesterName}</strong>
                        </div>
                        <div>
                          <span className="text-zinc-500">Setor:</span>{' '}
                          <span className="text-zinc-300">{req.sector}</span>
                        </div>
                        {req.destinationMachine && (
                          <div className="col-span-2">
                            <span className="text-zinc-500">Destino/Máquina:</span>{' '}
                            <span className="text-zinc-300">{req.destinationMachine}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Items Preview */}
                    <div className="mt-4 rounded-xl border border-zinc-800 bg-zinc-950/80 p-3 text-xs">
                      <div className="flex items-center justify-between text-[11px] font-semibold text-zinc-400 mb-2">
                        <span>Insumos Atendidos ({req.items?.length || 0})</span>
                        <span className="text-emerald-400 font-bold">
                          Total: {formatCurrency(req.totalEstimatedCost, settings.currencySymbol)}
                        </span>
                      </div>

                      <div className="space-y-1">
                        {(req.items || []).slice(0, 3).map((it: RequisitionItem, idx: number) => (
                          <div
                            key={it.id || idx}
                            className="flex items-center justify-between text-zinc-300"
                          >
                            <span className="truncate pr-2 font-mono text-[11px]">
                              <strong className="text-cyan-400">{it.code}</strong> - {it.description}
                            </span>
                            <span className="shrink-0 font-semibold text-zinc-400">
                              {it.quantity} {it.unit}
                            </span>
                          </div>
                        ))}
                        {(req.items?.length || 0) > 3 && (
                          <div className="text-[11px] font-bold text-zinc-500 pt-1">
                            + {(req.items?.length || 0) - 3} outro(s) insumo(s)...
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Actions Footer */}
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800/80 pt-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {/* Reopen Button */}
                      <button
                        type="button"
                        onClick={() => handleReopenOrder(req)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 px-2.5 py-1.5 text-xs font-bold text-amber-300 transition cursor-pointer"
                        title="Reabrir este pedido (retornar para a aba de Solicitações em Aberto)"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Reabrir Pedido</span>
                      </button>

                      {/* View */}
                      <button
                        type="button"
                        onClick={() => onPreviewRequisition(req)}
                        className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-800 px-2.5 py-1.5 text-xs font-semibold text-zinc-300 hover:bg-zinc-700 transition cursor-pointer"
                      >
                        <Eye className="h-3.5 w-3.5 text-cyan-400" />
                        <span>Ver</span>
                      </button>

                      {/* PDF */}
                      <button
                        type="button"
                        onClick={() => exportRequisitionPDF(req, settings)}
                        className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-800 px-2.5 py-1.5 text-xs font-semibold text-zinc-300 hover:bg-zinc-700 transition cursor-pointer"
                      >
                        <FileDown className="h-3.5 w-3.5 text-cyan-400" />
                        <span>PDF</span>
                      </button>

                      {/* WhatsApp */}
                      <button
                        type="button"
                        onClick={() => handleOpenWhatsApp(req)}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 transition cursor-pointer"
                      >
                        <MessageSquare className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">WhatsApp</span>
                      </button>

                      {/* Email */}
                      <button
                        type="button"
                        onClick={() => handleOpenEmail(req)}
                        className="inline-flex items-center gap-1 rounded-lg border border-sky-500/40 bg-sky-500/10 px-2.5 py-1.5 text-xs font-semibold text-sky-300 hover:bg-sky-500/20 transition cursor-pointer"
                      >
                        <Mail className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">E-mail</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-1">
                      {deleteConfirmId === req.id ? (
                        <div className="flex items-center gap-1.5 rounded-lg bg-rose-950/60 p-1 border border-rose-500/40 animate-in fade-in">
                          <span className="text-[10px] text-rose-300 font-semibold px-1">Excluir?</span>
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteRequisition(req.id);
                              setDeleteConfirmId(null);
                            }}
                            className="rounded bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white hover:bg-rose-500 cursor-pointer"
                          >
                            Sim
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteConfirmId(null)}
                            className="rounded bg-zinc-800 px-2 py-0.5 text-[10px] text-zinc-300 hover:bg-zinc-700 cursor-pointer"
                          >
                            Não
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setDeleteConfirmId(req.id)}
                          className="rounded-lg p-1.5 text-zinc-500 transition-colors hover:bg-rose-500/20 hover:text-rose-400 cursor-pointer"
                          title="Excluir do histórico"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* VIEW 3: IMPORTAR DE LISTA PRONTA DE MATERIAIS (BOM LISTS FULL SECTION)    */}
      {/* ========================================================================= */}
      {activeSubTab === 'import-bom' && (
        <div className="space-y-5 animate-in fade-in duration-200">
          {/* Header Banner */}
          <div className="rounded-2xl border border-amber-500/30 bg-gradient-to-br from-amber-950/20 via-zinc-900 to-zinc-900 p-5 shadow-lg">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-amber-500/40 bg-amber-500/10 text-amber-400 shadow-inner">
                  <Package className="h-6 w-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base sm:text-lg font-bold text-zinc-100">
                      Listas de Materiais Prontas para Transformar em Solicitação
                    </h2>
                    <span className="rounded-full border border-amber-500/30 bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-300 font-mono">
                      {lists.length} {lists.length === 1 ? 'lista' : 'listas'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-zinc-400">
                    Transforme uma lista pronta individualmente ou marque 2 ou mais listas abaixo para juntá-las em uma única solicitação de insumos (somando itens iguais automaticamente).
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsImportModalOpen(true)}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 px-4 py-2.5 text-xs font-bold transition shadow-md shadow-amber-950/50 cursor-pointer active:scale-95 shrink-0"
              >
                <Package className="h-4 w-4" />
                <span>Abrir em Janela Modal</span>
              </button>
            </div>
          </div>

          {/* Search & Machine Filter Bar for BOM Lists */}
          <div className="flex flex-col gap-3 rounded-2xl border border-zinc-800/80 bg-zinc-900/70 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-zinc-400" />
              <input
                type="text"
                value={bomSearchTerm}
                onChange={(e) => setBomSearchTerm(e.target.value)}
                placeholder="Pesquisar listas por nome da lista, máquina, cliente ou insumo..."
                className="w-full rounded-xl border border-zinc-700/80 bg-zinc-950/80 py-2 pl-10 pr-4 text-xs sm:text-sm text-zinc-100 placeholder-zinc-500 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
              />
            </div>

            {distinctBOMMachines.length > 0 && (
              <div className="flex items-center gap-1.5 rounded-xl border border-zinc-700/80 bg-zinc-950/80 px-2.5 py-1.5 text-xs">
                <Filter className="h-3.5 w-3.5 text-zinc-400" />
                <select
                  value={bomMachineFilter}
                  onChange={(e) => setBomMachineFilter(e.target.value)}
                  className="bg-transparent text-zinc-200 focus:outline-none cursor-pointer"
                >
                  <option value="ALL" className="bg-zinc-900">Todas as Máquinas</option>
                  {distinctBOMMachines.map((m) => (
                    <option key={m} value={m} className="bg-zinc-900">{m}</option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Multi-select Merge Action Bar */}
          {selectedBOMStats.count > 0 && (
            <div className="sticky top-16 z-20 flex flex-col gap-3 rounded-2xl border border-amber-500/50 bg-zinc-950/95 p-4 shadow-xl shadow-amber-950/40 backdrop-blur-md lg:flex-row lg:items-center lg:justify-between animate-in fade-in slide-in-from-top-2 duration-150">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/20 px-3 py-1.5 font-bold text-amber-300">
                  <Layers className="h-4 w-4" />
                  {selectedBOMStats.count} {selectedBOMStats.count === 1 ? 'lista selecionada' : 'listas selecionadas'}
                </span>
                <span className="text-zinc-300">
                  Total combinado: <strong className="text-zinc-100">{selectedBOMStats.totalItems} itens</strong> •{' '}
                  <strong className="font-mono text-emerald-400">
                    {formatCurrency(selectedBOMStats.totalCost, settings.currencySymbol)}
                  </strong>
                </span>
                <label className="flex items-center gap-1.5 text-zinc-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={mergeBOMDuplicates}
                    onChange={(e) => setMergeBOMDuplicates(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-zinc-700 bg-zinc-800 text-amber-500 focus:ring-amber-500"
                  />
                  <span>Somar itens repetidos</span>
                </label>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedBOMIds([])}
                  className="rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-semibold text-zinc-300 hover:bg-zinc-800 transition cursor-pointer"
                >
                  Limpar seleção
                </button>
                <button
                  type="button"
                  onClick={handleMergeSelectedBOMs}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-400 px-4 py-2 text-xs font-bold text-zinc-950 shadow-md shadow-amber-950/50 transition hover:brightness-110 active:scale-95 cursor-pointer"
                >
                  <Layers className="h-4 w-4" />
                  <span>
                    {selectedBOMStats.count === 1
                      ? 'Transformar 1 Lista em Solicitação'
                      : `Juntar ${selectedBOMStats.count} Listas em 1 Solicitação`}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* BOM Lists Grid */}
          {filteredBOMLists.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/30 p-12 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-zinc-700 bg-zinc-800/80 text-zinc-400 mb-4">
                <Package className="h-7 w-7" />
              </div>
              <h3 className="text-base font-bold text-zinc-200">
                {lists.length === 0
                  ? 'Nenhuma lista de materiais cadastrada no momento'
                  : 'Nenhuma lista encontrada para a busca'}
              </h3>
              <p className="mt-1 max-w-md text-xs text-zinc-400 sm:text-sm mx-auto">
                {lists.length === 0
                  ? 'Crie listas de materiais na aba "Listas" para poder importá-las e transformá-las em solicitações de insumos.'
                  : 'Tente alterar os termos da busca ou limpar o filtro de máquinas.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              {filteredBOMLists.map((list) => {
                const totalCost = (list.items || []).reduce((acc, i) => acc + (Number(i.totalCost) || 0), 0);
                const itemsCount = list.items?.length || 0;
                const isSelected = validSelectedBOMIds.includes(list.id);

                return (
                  <div
                    key={list.id}
                    className={`flex flex-col justify-between rounded-2xl border p-5 shadow-lg transition-all ${
                      isSelected
                        ? 'border-amber-500 bg-amber-950/15 ring-1 ring-amber-500/40'
                        : 'border-zinc-800 bg-zinc-900/90 hover:border-amber-500/50 hover:bg-zinc-900'
                    }`}
                  >
                    <div>
                      {/* Top row */}
                      <div className="flex items-start justify-between gap-2 border-b border-zinc-800/80 pb-3">
                        <div className="flex items-start gap-3">
                          <button
                            type="button"
                            onClick={() => toggleBOMSelection(list.id)}
                            title={isSelected ? 'Desmarcar lista' : 'Marcar lista para juntar em uma solicitação'}
                            className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors cursor-pointer ${
                              isSelected
                                ? 'border-amber-400 bg-amber-500 text-zinc-950'
                                : 'border-zinc-600 bg-zinc-950 text-transparent hover:border-amber-400'
                            }`}
                          >
                            <Check className="h-3.5 w-3.5 stroke-[3]" />
                          </button>

                          <div>
                            <div className="flex flex-wrap items-center gap-2 mb-1">
                              <span className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 text-[10px] font-bold text-cyan-300">
                                <Package className="h-3 w-3" />
                                BOM DE MATERIAIS
                              </span>
                              {isSelected && (
                                <span className="rounded-lg border border-amber-500/40 bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                                  Selecionada para juntar
                                </span>
                              )}
                            </div>
                            <h3
                              onClick={() => toggleBOMSelection(list.id)}
                              className="cursor-pointer font-bold text-base text-zinc-100 hover:text-amber-300 transition-colors"
                            >
                              {list.name}
                            </h3>
                            <div className="mt-1 flex items-center gap-1.5 text-xs text-zinc-400">
                              <Cog className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
                              <span>Máquina: <strong className="text-zinc-200">{list.machine || 'Geral'}</strong></span>
                            </div>
                          </div>
                        </div>

                        <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold border shrink-0 ${
                          list.status === 'Concluída' || list.status === 'Aprovada'
                            ? 'border-emerald-500/30 bg-emerald-950/40 text-emerald-400'
                            : 'border-cyan-500/30 bg-cyan-950/40 text-cyan-400'
                        }`}>
                          {list.status}
                        </span>
                      </div>

                      {/* Details row */}
                      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-zinc-400">
                        {list.client && (
                          <div className="flex items-center gap-1 text-zinc-300">
                            <Building2 className="h-3.5 w-3.5 text-purple-400" />
                            <span>Cliente: <strong className="text-zinc-200">{list.client}</strong></span>
                          </div>
                        )}
                        <div className="flex items-center gap-1 text-zinc-400">
                          <Calendar className="h-3.5 w-3.5 text-zinc-500" />
                          <span>{formatDate(list.date)}</span>
                        </div>
                        {list.responsible && (
                          <div className="flex items-center gap-1 text-zinc-400">
                            <User className="h-3.5 w-3.5 text-zinc-500" />
                            <span>{list.responsible}</span>
                          </div>
                        )}
                      </div>

                      {/* Insumos preview */}
                      {list.items && list.items.length > 0 && (
                        <div className="mt-3.5 rounded-xl border border-zinc-800 bg-zinc-950/60 p-3 text-xs text-zinc-400">
                          <div className="flex items-center justify-between font-semibold text-zinc-300 mb-1.5">
                            <span>Insumos da Lista ({itemsCount} itens):</span>
                            <span className="font-mono text-emerald-400 font-bold">
                              {formatCurrency(totalCost, settings.currencySymbol)}
                            </span>
                          </div>
                          <div className="space-y-1 line-clamp-3">
                            {list.items.slice(0, 3).map((it, idx) => (
                              <div key={it.id || idx} className="truncate text-zinc-400">
                                • <strong className="text-zinc-200">{it.description}</strong>{' '}
                                <span className="text-zinc-500 font-mono">({it.quantity} {it.unit})</span>
                              </div>
                            ))}
                            {list.items.length > 3 && (
                              <div className="text-[11px] text-amber-400/90 font-semibold pt-0.5">
                                + mais {list.items.length - 3} insumo(s) na lista...
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Action footer */}
                    <div className="mt-4 pt-3 border-t border-zinc-800/80 flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => toggleBOMSelection(list.id)}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                          isSelected
                            ? 'border-amber-500/50 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30'
                            : 'border-zinc-700 bg-zinc-800/80 text-zinc-300 hover:border-amber-500/40 hover:text-amber-300'
                        }`}
                      >
                        <Layers className="h-3.5 w-3.5" />
                        <span>{isSelected ? 'Selecionada p/ juntar' : 'Selecionar p/ juntar'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenNewRequisitionModal(list.id)}
                        className="inline-flex items-center gap-2 rounded-xl border border-amber-500/50 bg-amber-500/15 hover:bg-amber-500 hover:text-zinc-950 px-4 py-2 text-xs font-bold text-amber-300 transition-all shadow-sm active:scale-95 cursor-pointer"
                        title="Transformar esta lista em solicitação de insumos"
                      >
                        <ClipboardList className="h-4 w-4" />
                        <span>Transformar em Solicitação</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* MODAL 1: Importar de Lista Pronta de Materiais (BOM) */}
      <ImportBOMListModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        lists={lists}
        settings={settings}
        onSelectList={(listId) => {
          setIsImportModalOpen(false);
          onOpenNewRequisitionModal(listId);
        }}
        onSelectLists={(listIds, mergeDuplicates) => {
          setIsImportModalOpen(false);
          onOpenNewRequisitionModal(listIds, mergeDuplicates);
        }}
      />

      {/* MODAL 2: Dividir Solicitação por Fornecedor & Cotação */}
      <SplitRequisitionModal
        key={splitModalRequisition?.id || 'none'}
        isOpen={Boolean(splitModalRequisition)}
        onClose={() => setSplitModalRequisition(null)}
        requisition={splitModalRequisition}
        partners={partners}
        settings={settings}
      />
    </div>
  );
};
