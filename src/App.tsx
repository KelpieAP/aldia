import { useEffect, useState } from 'react';
import {
  BadgeCheck,
  Building2,
  Code2,
  Dumbbell,
  HelpCircle,
  Loader2,
  Music,
  QrCode,
  RotateCcw,
  Send,
  Smartphone,
  UserPlus,
} from 'lucide-react';
import type { MemberRecord, OrgDashboard, SystemConfigStatus } from '../shared/types';
import { MemberDrawer } from './components/MemberDrawer';
import { MemberMobilePreview } from './components/MemberMobilePreview';
import { AddMemberModal } from './components/AddMemberModal';
import { LegalModal } from './components/LegalModals';
import { ProjectStorySection } from './components/ProjectStorySection';
import { LiveEngineShowcase } from './components/LiveEngineShowcase';

interface OrgSummary {
  id: string;
  name: string;
  category: string;
  city: string;
  billingPeriod: string;
}

function getOrgIcon(id: string) {
  if (id.includes('gym')) return Dumbbell;
  if (id.includes('academia')) return Music;
  return Building2;
}

export default function App() {
  const [config, setConfig] = useState<SystemConfigStatus | null>(null);
  const [orgs, setOrgs] = useState<OrgSummary[]>([]);
  const [activeOrgId, setActiveOrgId] = useState<string>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('org') || 'gym-fuerza';
  });
  const [standaloneMemberId, setStandaloneMemberId] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('socio');
  });

  const [org, setOrg] = useState<OrgDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [isDemoPesoMode, setIsDemoPesoMode] = useState(true);
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);

  const [showAddModal, setShowAddModal] = useState(false);
  const [legalModal, setLegalModal] = useState<'privacy' | 'howto' | 'code' | null>(null);
  const [batchCharging, setBatchCharging] = useState(false);
  const [chargingRowId, setChargingRowId] = useState<string | null>(null);
  const [resetting, setResetting] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const showToast = (type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast((curr) => (curr?.text === text ? null : curr)), 4200);
  };

  useEffect(() => {
    fetch('/api/config')
      .then((r) => r.json())
      .then((c: SystemConfigStatus) => setConfig(c))
      .catch(() => null);

    fetch('/api/orgs')
      .then((r) => r.json())
      .then((data: { orgs: OrgSummary[] }) => setOrgs(data.orgs))
      .catch(() => null);
  }, []);

  useEffect(() => {
    setLoading(true);
    setSelectedMemberId(null);

    fetch(`/api/orgs/${activeOrgId}`)
      .then((r) => r.json())
      .then((data: { org?: OrgDashboard }) => {
        if (data.org) setOrg(data.org);
      })
      .finally(() => setLoading(false));

    const es = new EventSource(`/api/orgs/${activeOrgId}/stream`);

    es.addEventListener('org_updated', (ev) => {
      const data = JSON.parse((ev as MessageEvent).data) as { org: OrgDashboard };
      setOrg(data.org);
    });

    es.addEventListener('member_paid', (ev) => {
      const data = JSON.parse((ev as MessageEvent).data) as {
        member: MemberRecord;
        org: OrgDashboard;
      };
      setOrg(data.org);
      showToast(
        'ok',
        `Mensualidad confirmada: ${data.member.fullName} · Pase ${data.member.accessCode} activo`
      );
    });

    es.addEventListener('idempotency_blocked', (ev) => {
      const data = JSON.parse((ev as MessageEvent).data) as { org: OrgDashboard };
      setOrg(data.org);
      showToast('ok', 'Webhook duplicado bloqueado por idempotencia.');
    });

    return () => es.close();
  }, [activeOrgId]);

  const selectOrg = (id: string) => {
    setActiveOrgId(id);
    const url = new URL(window.location.href);
    url.searchParams.set('org', id);
    window.history.replaceState({}, '', url.toString());
  };

  const handleBatchCharge = async () => {
    if (!org) return;
    setBatchCharging(true);
    try {
      const res = await fetch(`/api/orgs/${org.id}/charge-pending`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isDemoPesoMode }),
      });
      const data = (await res.json()) as {
        sentCount: number;
        errors: string[];
        org: OrgDashboard;
      };
      if (data.org) setOrg(data.org);
      if (data.errors?.length) {
        if (data.sentCount === 0) {
          showToast(
            'err',
            "Los teléfonos precargados son ficticios y no tienen CoDi activo. Usa '+ Nuevo socio' con tu celular o genera un Código QR en cualquier fila."
          );
        } else {
          showToast(
            'ok',
            `Se enviaron ${data.sentCount} cobros. (${data.errors.length} teléfonos ficticios omitidos; usa '+ Nuevo socio' o QR).`
          );
        }
      } else {
        showToast('ok', `Se enviaron ${data.sentCount} cobros CoDi Push en 1 clic.`);
      }
    } finally {
      setBatchCharging(false);
    }
  };

  const handleQuickQrRow = async (member: MemberRecord) => {
    setChargingRowId(member.id);
    try {
      const res = await fetch(`/api/members/${member.id}/charge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ peyMethod: 'qr', isDemoPesoMode }),
      });
      const data = (await res.json()) as { org?: OrgDashboard; error?: string };
      if (!res.ok) throw new Error(data.error || 'Error generando QR CoDi');
      if (data.org) setOrg(data.org);
      setSelectedMemberId(member.id);
      showToast('ok', `Código QR CoDi listo para ${member.fullName}.`);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Error generando QR CoDi');
    } finally {
      setChargingRowId(null);
    }
  };

  const handleQuickPushRow = async (member: MemberRecord) => {
    setChargingRowId(member.id);
    try {
      const res = await fetch(`/api/members/${member.id}/charge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ peyMethod: 'pn', isDemoPesoMode }),
      });
      const data = (await res.json()) as { org?: OrgDashboard; error?: string };
      if (!res.ok) throw new Error(data.error || 'Error enviando cobro');
      if (data.org) setOrg(data.org);
      setSelectedMemberId(member.id);
      showToast('ok', `Push CoDi enviado a ${member.fullName}.`);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Error enviando Push CoDi');
    } finally {
      setChargingRowId(null);
    }
  };

  const handleAddMember = async (payload: {
    fullName: string;
    planLabel: string;
    phoneNumber: string;
    monthlyFeeMxn: number;
  }) => {
    if (!org) return;
    const res = await fetch(`/api/orgs/${org.id}/members`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as { member?: MemberRecord; org?: OrgDashboard; error?: string };
    if (!res.ok || !data.member) {
      showToast('err', data.error || 'No se pudo agregar el socio');
      return;
    }
    if (data.org) setOrg(data.org);
    setSelectedMemberId(data.member.id);
    showToast('ok', `${data.member.fullName} agregado. Listo para enviar cobro CoDi.`);
  };

  const handleReset = async () => {
    if (!org) return;
    setResetting(true);
    try {
      const res = await fetch(`/api/orgs/${org.id}/reset`, { method: 'POST' });
      const data = (await res.json()) as { org?: OrgDashboard };
      if (data.org) setOrg(data.org);
      setSelectedMemberId(null);
      showToast('ok', 'Padrón de socios reiniciado.');
    } finally {
      setResetting(false);
    }
  };

  const selectedMember =
    org && selectedMemberId ? org.members.find((m) => m.id === selectedMemberId) || null : null;
  const standaloneMember =
    org && standaloneMemberId ? org.members.find((m) => m.id === standaloneMemberId) || null : null;

  // --- STANDALONE MEMBER PORTAL (?socio=...) ---
  if (standaloneMember && org) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8F7F4] p-4">
        {toast && (
          <div className="fixed top-4 right-4 z-50 rounded-2xl border border-[#E5E2DC] bg-white px-4 py-3 text-xs font-semibold shadow-lg">
            {toast.text}
          </div>
        )}
        <div className="w-full max-w-md rounded-3xl border border-[#E5E2DC] bg-white shadow-xl">
          <MemberDrawer
            member={standaloneMember}
            org={org}
            config={config}
            isDemoPesoMode={isDemoPesoMode}
            standalone
            onRefreshOrg={setOrg}
            onNotice={showToast}
          />
        </div>
        <button
          type="button"
          onClick={() => {
            setStandaloneMemberId(null);
            const url = new URL(window.location.href);
            url.searchParams.delete('socio');
            window.history.replaceState({}, '', url.toString());
          }}
          className="mt-4 cursor-pointer text-xs font-medium text-gray-500 underline"
        >
          Abrir consola de administración AlDía
        </button>
        <p className="mt-4 max-w-md text-center text-[11px] leading-relaxed text-gray-500">
          Proyecto desarrollado para el <strong>Hackatón México 2026</strong> · Creado por{' '}
          <strong className="text-gray-800">Kelpie Alcalá</strong>.
          <br />
          <strong>AlDía</strong> integra pagos CoDi® mediante el API de pey. No es un producto
          oficial de pey ni de Banco de México.{' '}
          <button
            type="button"
            onClick={() => setLegalModal('privacy')}
            className="cursor-pointer font-semibold text-gray-800 underline"
          >
            Aviso de Privacidad
          </button>
        </p>
        {legalModal && (
          <LegalModal
            mode={legalModal}
            githubRepoUrl={config?.githubRepoUrl}
            onClose={() => setLegalModal(null)}
          />
        )}
      </div>
    );
  }

  const collectedPct =
    org && org.totalExpectedMxn > 0
      ? Math.min(100, Math.round((org.totalCollectedMxn / org.totalExpectedMxn) * 100))
      : 0;

  return (
    <div className="min-h-screen bg-[#F8F7F4] text-[#111827] lg:flex">
      {/* Toast */}
      {toast && (
        <div className="fixed top-4 right-4 z-50 max-w-sm rounded-2xl border border-[#E5E2DC] bg-white px-4 py-3 text-xs font-semibold shadow-lg">
          <div className="flex items-center gap-2">
            <span
              className={`h-2 w-2 rounded-full ${
                toast.type === 'ok' ? 'bg-emerald-600' : 'bg-amber-600'
              }`}
            />
            <span>{toast.text}</span>
          </div>
        </div>
      )}

      {/* LEFT DARK PINE SIDEBAR */}
      <aside className="flex flex-col justify-between bg-[#102A26] p-6 text-white lg:min-h-screen lg:w-72 lg:shrink-0">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-400 text-[#102A26]">
              <BadgeCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-bold leading-none text-white">AlDía</h1>
              <p className="mt-0.5 text-[11px] text-emerald-200/75">
                Mensualidades con CoDi®
              </p>
            </div>
          </div>

          {/* Org Switcher */}
          <div className="mt-8">
            <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-200/60">
              Negocios demo
            </p>
            <div className="mt-2.5 space-y-1.5">
              {orgs.map((o) => {
                const Icon = getOrgIcon(o.id);
                const active = o.id === activeOrgId;
                return (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => selectOrg(o.id)}
                    className={`flex w-full cursor-pointer items-center gap-3 rounded-2xl px-3.5 py-2.5 text-left transition ${
                      active
                        ? 'bg-white/15 text-white shadow-xs'
                        : 'text-emerald-100/70 hover:bg-white/8 hover:text-white'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0 text-emerald-300" />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold">{o.name}</p>
                      <p className="text-[10px] text-emerald-200/70">
                        {o.category} · {o.city}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sidebar Live Meter */}
          {org && (
            <div className="mt-7 rounded-2xl bg-white/8 p-4">
              <div className="flex items-baseline justify-between text-xs">
                <span className="text-emerald-100/80">Cobranza del mes</span>
                <span className="font-mono font-bold text-emerald-300">{collectedPct}%</span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-black/25">
                <div
                  className="h-full rounded-full bg-emerald-400 transition-all duration-500"
                  style={{ width: `${collectedPct}%` }}
                />
              </div>
              <p className="mt-2 text-[11px] text-emerald-100/70">
                {org.paidCount} de {org.members.length} socios al corriente
              </p>
            </div>
          )}
        </div>

        {/* Bottom Sidebar Controls */}
        <div className="mt-8 space-y-3 border-t border-white/10 pt-5 text-xs">
          <button
            type="button"
            onClick={() => setIsDemoPesoMode((v) => !v)}
            className={`flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2 font-semibold transition ${
              isDemoPesoMode
                ? 'bg-emerald-400/20 text-emerald-200 border border-emerald-400/30'
                : 'bg-white/8 text-emerald-100/70'
            }`}
          >
            <span>Modo Demo $0.01 MXN</span>
            <span
              className={`h-2 w-2 rounded-full ${
                isDemoPesoMode ? 'bg-emerald-300' : 'bg-white/30'
              }`}
            />
          </button>

          {config && (
            <div className="flex items-center justify-between px-1 text-[11px] text-emerald-100/70">
              <span>Entorno CoDi</span>
              <span className="font-semibold text-white">
                {config.peyMode === 'production' ? 'Producción' : 'Prueba local'}
              </span>
            </div>
          )}

          <div className="flex items-center justify-between px-1 pt-1 text-[11px] text-emerald-200/80">
            <button
              type="button"
              onClick={() => setLegalModal('howto')}
              className="inline-flex cursor-pointer items-center gap-1 hover:text-white"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              Cómo funciona
            </button>
                        <a
              href="https://youtu.be/A9Dfuy7R_Jc"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white px-3 py-1.5 text-xs font-semibold text-neutral-800 hover:bg-neutral-100"
            >
              <span>▶</span>
              Video Demo
            </a>
            <a
              href="https://wa.me/?text=Hola,%20paga%20tu%20cobro%20CoDi%20($0%20comisi%C3%B3n)%20aqu%C3%AD:%20https://aldia-apht.onrender.com"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
            >
              WhatsApp
            </a>
            {config?.githubRepoUrl ? (
              <a
                href={config.githubRepoUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 hover:text-white"
              >
                <Code2 className="h-3.5 w-3.5" />
                Código
              </a>
            ) : (
              <button
                type="button"
                onClick={() => setLegalModal('code')}
                className="inline-flex cursor-pointer items-center gap-1 hover:text-white"
              >
                <Code2 className="h-3.5 w-3.5" />
                Código
              </button>
            )}
            <button
              type="button"
              onClick={() => setLegalModal('privacy')}
              className="cursor-pointer hover:text-white"
            >
              Privacidad
            </button>
          </div>
        </div>
      </aside>

      {/* MAIN ALABASTER WORKSPACE */}
      <main className="flex-1 p-5 sm:p-8 lg:p-10">
        {loading || !org ? (
          <div className="flex h-80 items-center justify-center">
            <Loader2 className="h-7 w-7 animate-spin text-gray-400" />
          </div>
        ) : (
          <div className="mx-auto max-w-5xl space-y-6">
            {/* Workspace Header */}
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-[#E5E2DC] bg-white px-3 py-1 text-[11px] font-bold tracking-wide text-[#102A26] shadow-2xs">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                  Hackatón México 2026 · Proyecto participante
                </div>
                <p className="text-xs font-semibold uppercase tracking-wider text-emerald-800">
                  {org.category} · {org.city} · {org.billingPeriod}
                </p>
                <h2 className="mt-1 font-display text-3xl font-bold text-gray-900 sm:text-4xl">
                  {org.name}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {config?.githubRepoUrl ? (
                  <a
                    href={config.githubRepoUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1.5 rounded-2xl bg-[#EFECE6] px-3.5 py-2.5 text-xs font-bold text-gray-800 hover:bg-[#E5E2DC]"
                  >
                    <Code2 className="h-3.5 w-3.5 text-[#102A26]" />
                    Ver el código
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => setLegalModal('code')}
                    className="flex cursor-pointer items-center gap-1.5 rounded-2xl bg-[#EFECE6] px-3.5 py-2.5 text-xs font-bold text-gray-800 hover:bg-[#E5E2DC]"
                  >
                    <Code2 className="h-3.5 w-3.5 text-[#102A26]" />
                    Ver el código
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowAddModal(true)}
                  className="flex cursor-pointer items-center gap-1.5 rounded-2xl border border-[#E5E2DC] bg-white px-4 py-2.5 text-xs font-semibold text-gray-800 hover:border-[#102A26]"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Nuevo socio
                </button>
                <button
                  type="button"
                  disabled={org.pendingCount === 0 || batchCharging}
                  onClick={() => void handleBatchCharge()}
                  className="flex cursor-pointer items-center gap-1.5 rounded-2xl bg-[#102A26] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#193d37] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {batchCharging ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5 text-emerald-300" />
                  )}
                  Cobrar pendientes ({org.pendingCount})
                </button>
                <button
                  type="button"
                  onClick={() => void handleReset()}
                  disabled={resetting}
                  className="flex cursor-pointer items-center gap-1 rounded-2xl border border-[#E5E2DC] bg-white px-3 py-2.5 text-xs font-semibold text-gray-500 hover:text-gray-900"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reiniciar
                </button>
              </div>
            </div>

                    {/* Quick-start 3-step bar */}
        <div className=" flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-black/10 bg-white/90 px-4 py-2.5 text-xs font-medium text-neutral-700 shadow-2xs">
          <span className="font-bold text-neutral-900">Cómo probar en 3 pasos:</span>
          <span className="rounded-full bg-neutral-100 px-3 py-1">1. Elige miembro con cuota pendiente</span>
          <span className="text-neutral-400">→</span>
          <span className="rounded-full bg-emerald-50 px-3 py-1 font-semibold text-emerald-800">2. Cobra con CoDi® ($0.01 Demo)</span>
          <span className="text-neutral-400">→</span>
          <span className="rounded-full bg-neutral-100 px-3 py-1">3. Recibo conciliado al instante</span>
        </div>

        {/* 4 Clean KPI Cards */}
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div className="rounded-2xl border border-[#E5E2DC] bg-white p-4">
                <p className="text-xs font-medium text-gray-500">Cobrado del mes</p>
                <p className="mt-1 font-display text-2xl font-bold text-emerald-700">
                  ${org.totalCollectedMxn.toLocaleString('es-MX')}
                </p>
              </div>
              <div className="rounded-2xl border border-[#E5E2DC] bg-white p-4">
                <p className="text-xs font-medium text-gray-500">Meta del padrón</p>
                <p className="mt-1 font-display text-2xl font-bold text-gray-900">
                  ${org.totalExpectedMxn.toLocaleString('es-MX')}
                </p>
              </div>
              <div className="rounded-2xl border border-[#E5E2DC] bg-white p-4">
                <p className="text-xs font-medium text-gray-500">Pases activos</p>
                <p className="mt-1 font-display text-2xl font-bold text-gray-900">
                  {org.paidCount} / {org.members.length}
                </p>
              </div>
              <div className="rounded-2xl border border-[#E5E2DC] bg-white p-4">
                <p className="text-xs font-medium text-gray-500">Ahorro en comisiones</p>
                <p className="mt-1 font-display text-2xl font-bold text-[#102A26]">
                  ${org.savedCommissionMxn.toFixed(2)}
                </p>
              </div>
            </div>

            {/* Member Billing Ledger Table */}
            <div className="overflow-hidden rounded-3xl border border-[#E5E2DC] bg-white shadow-xs">
              <div className="flex items-center justify-between border-b border-[#EFECE6] px-6 py-4">
                <h3 className="font-display text-base font-bold text-gray-900">
                  Padrón de mensualidades
                </h3>
                <span className="text-xs text-gray-500">
                  Haz clic en cualquier socio para ver su Pase QR o cobrar
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#EFECE6] bg-[#FAF9F5] text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                    <tr>
                      <th className="px-6 py-3">Socio / Unidad</th>
                      <th className="px-4 py-3">Plan</th>
                      <th className="px-4 py-3">Celular</th>
                      <th className="px-4 py-3">Cuota</th>
                      <th className="px-4 py-3">Estado</th>
                      <th className="px-6 py-3 text-right">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1EEE8]">
                    {org.members.map((m) => (
                      <tr
                        key={m.id}
                        onClick={() => setSelectedMemberId(m.id)}
                        className="cursor-pointer transition hover:bg-[#FAF9F5]"
                      >
                        <td className="px-6 py-3.5 font-semibold text-gray-900">{m.fullName}</td>
                        <td className="px-4 py-3.5 text-gray-600">{m.planLabel}</td>
                        <td className="px-4 py-3.5 font-mono text-gray-500">
                          ***{m.phoneNumber.slice(-4)}
                        </td>
                        <td className="px-4 py-3.5 font-semibold text-gray-900">
                          ${m.monthlyFeeMxn.toFixed(0)}
                        </td>
                        <td className="px-4 py-3.5">
                          {m.status === 'paid' && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                              Al corriente ✓
                            </span>
                          )}
                          {m.status === 'requested' && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2.5 py-0.5 text-[11px] font-bold text-sky-800">
                              Cobro enviado
                            </span>
                          )}
                          {m.status === 'pending' && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                              Pendiente
                            </span>
                          )}
                        </td>
                        <td
                          className="px-6 py-3.5 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {m.status === 'pending' ? (
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                disabled={chargingRowId === m.id}
                                onClick={() => void handleQuickPushRow(m)}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-[#102A26] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#193d37] disabled:opacity-50"
                              >
                                {chargingRowId === m.id ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <Smartphone className="h-3 w-3 text-emerald-300" />
                                )}
                                Push
                              </button>
                              <button
                                type="button"
                                disabled={chargingRowId === m.id}
                                onClick={() => void handleQuickQrRow(m)}
                                title="Generar QR CoDi sin ingresar teléfono"
                                className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#E5E2DC] bg-white px-2.5 py-1.5 text-[11px] font-bold text-gray-800 hover:border-[#102A26] disabled:opacity-50"
                              >
                                <QrCode className="h-3 w-3 text-emerald-700" />
                                QR
                              </button>
                            </div>
                          ) : m.status === 'requested' ? (
                            <button
                              type="button"
                              onClick={() => setSelectedMemberId(m.id)}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-3 py-1.5 text-[11px] font-bold text-sky-800 hover:bg-sky-100"
                            >
                              Ver cobro
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setSelectedMemberId(m.id)}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#E5E2DC] bg-white px-3 py-1.5 text-[11px] font-semibold text-gray-800 hover:border-[#102A26]"
                            >
                              <QrCode className="h-3 w-3 text-emerald-700" />
                              Pase QR
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Live Member Mobile Preview & Story Section */}
            <MemberMobilePreview
              org={org}
              selectedMember={selectedMember}
              isDemoPesoMode={isDemoPesoMode}
              onSelectMember={(id) => setSelectedMemberId(id)}
            />

            <LiveEngineShowcase />
        <ProjectStorySection
              githubRepoUrl={config?.githubRepoUrl}
              onOpenCodeModal={() => setLegalModal('code')}
            />

            {/* Footer Disclaimer */}
            <div className="space-y-1 border-t border-[#E5E2DC] pt-5 text-center text-[11px] text-gray-500">
              <p className="text-xs font-medium text-gray-800">
                Proyecto desarrollado para el <strong>Hackatón México 2026</strong> · Creado por{' '}
                <strong>Kelpie Alcalá</strong>.
              </p>
              <p>
                <strong>AlDía</strong> integra pagos CoDi® mediante el API de pey. No es un producto
                oficial de pey ni de Banco de México. Los negocios, socios y teléfonos precargados
                son ficticios para demostración.{' '}
                <button
                  type="button"
                  onClick={() => setLegalModal('privacy')}
                  className="cursor-pointer font-semibold text-gray-800 underline"
                >
                  Aviso de Privacidad
                </button>
              </p>
            </div>
          </div>
        )}
      </main>

      {selectedMember && org && (
        <MemberDrawer
          member={selectedMember}
          org={org}
          config={config}
          isDemoPesoMode={isDemoPesoMode}
          onRefreshOrg={setOrg}
          onNotice={showToast}
          onClose={() => setSelectedMemberId(null)}
        />
      )}

      {showAddModal && org && (
        <AddMemberModal
          orgName={org.name}
          defaultPlan={org.defaultPlanLabel}
          defaultFee={org.defaultFeeMxn}
          onAdd={handleAddMember}
          onClose={() => setShowAddModal(false)}
        />
      )}

      {legalModal && (
        <LegalModal
          mode={legalModal}
          githubRepoUrl={config?.githubRepoUrl}
          onClose={() => setLegalModal(null)}
        />
      )}
    </div>
  );
}
