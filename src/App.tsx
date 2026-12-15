import { useEffect, useState } from 'react';
import {
  BadgeCheck,
  Building2,
  Dumbbell,
  Loader2,
  Music,
  QrCode,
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
import { CompactMenu } from './components/CompactMenu';
import { RevealSection } from './components/RevealSection';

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

function initialsOf(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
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
      showToast('ok', `Mensualidad confirmada: ${data.member.fullName} · Pase ${data.member.accessCode} activo`);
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
            "Los teléfonos precargados son ficticios. Usa '+ Nuevo socio' con tu celular o genera un Código QR."
          );
        } else {
          showToast('ok', `Se enviaron ${data.sentCount} cobros. (${data.errors.length} teléfonos ficticios omitidos).`);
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

  if (standaloneMember && org) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F5F4F0] p-4">
        {toast && (
          <div role="status" aria-live="polite" className="fixed bottom-5 left-5 z-[80] pointer-events-auto rounded-2xl border border-[#E5E2DA] bg-white px-4 py-3 text-xs font-semibold shadow-lg">
            {toast.text}
          </div>
        )}
        <div className="w-full max-w-md rounded-3xl border border-[#E5E2DA] bg-white shadow-xl">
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
          <strong className="text-[#182322]">Kelpie Alcalá</strong>.
          <br />
          <strong>AlDía</strong> integra pagos CoDi® mediante el API de pey. No es un producto
          oficial de pey ni de Banco de México.{' '}
          <button
            type="button"
            onClick={() => setLegalModal('privacy')}
            className="cursor-pointer font-semibold text-[#182322] underline"
          >
            Aviso de Privacidad
          </button>
        </p>
        {legalModal && (
          <LegalModal mode={legalModal} githubRepoUrl={config?.githubRepoUrl} onClose={() => setLegalModal(null)} />
        )}
      </div>
    );
  }

  const collectedPct =
    org && org.totalExpectedMxn > 0
      ? Math.min(100, Math.round((org.totalCollectedMxn / org.totalExpectedMxn) * 100))
      : 0;
  const paidMembersPct =
    org && org.members.length > 0
      ? Math.min(100, Math.round((org.paidCount / org.members.length) * 100))
      : 0;

  return (
    <div className="min-h-screen bg-[#F5F4F0] text-[#182322] lg:grid lg:grid-cols-[260px_1fr]">
      {toast && (
        <div role="status" aria-live="polite" className="fixed bottom-5 left-5 z-[80] pointer-events-auto max-w-sm rounded-2xl border border-[#E5E2DA] bg-white px-4 py-3 text-xs font-semibold shadow-lg">
          <div className="flex items-center gap-2">
            <span className={`h-2 w-2 rounded-full ${toast.type === 'ok' ? 'bg-emerald-600' : 'bg-amber-600'}`} />
            <span>{toast.text}</span>
          </div>
        </div>
      )}

      {/* Mobile Compact Header */}
      <header className="flex items-center justify-between bg-[#0F2E2C] px-5 py-4 text-white lg:hidden">
        <div className="flex items-center gap-2.5">
          <BadgeCheck className="h-5 w-5 text-teal-300" />
          <span className="text-lg font-bold">AlDía</span>
        </div>
        <CompactMenu
          isDemoPesoMode={isDemoPesoMode}
          onToggleDemoPeso={() => {
            setIsDemoPesoMode((v) => {
              const next = !v;
              showToast('ok', next ? 'Modo Jurado ($0.01 MXN) activado.' : 'Modo Monto Real activado.');
              return next;
            });
          }}
          peyMode={config?.peyMode}
          videoUrl="https://youtu.be/T37N61m34jE"
          githubRepoUrl={config?.githubRepoUrl}
          onReset={() => void handleReset()}
          resetting={resetting}
          onOpenHowTo={() => setLegalModal('howto')}
          onOpenCode={() => setLegalModal('code')}
          onOpenPrivacy={() => setLegalModal('privacy')}
        />
      </header>

      {/* Private Club Dark-Teal Sidebar */}
      <aside className="hidden flex-col justify-between bg-[#0F2E2C] p-6 text-[#E2ECEB] lg:sticky lg:top-0 lg:flex lg:h-screen">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-400 text-[#0F2E2C]">
              <BadgeCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xl font-bold tracking-tight text-white">AlDía</div>
              <div className="text-[11px] text-teal-200/75">Club &amp; Membresías</div>
            </div>
          </div>

          <div className="mt-8 space-y-1.5">
            <p className="px-2 text-[10px] font-bold tracking-widest text-teal-200/60 uppercase">
              Clubes demo
            </p>
            {orgs.map((o) => {
              const Icon = getOrgIcon(o.id);
              const active = o.id === activeOrgId;
              return (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => selectOrg(o.id)}
                  className={`flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                    active ? 'bg-[#194542] text-white' : 'text-[#99B8B5] hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0 text-teal-300" />
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold">{o.name}</div>
                    <div className="text-[10px] opacity-75">{o.category}</div>
                  </div>
                </button>
              );
            })}
          </div>

          {org && (
            <div className="mt-7 rounded-2xl bg-white/8 p-4">
              <div className="flex justify-between text-xs">
                <span className="text-teal-100/80">Cobranza del mes</span>
                <span className="font-mono font-bold text-teal-300">{collectedPct}%</span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-black/25">
                <div className="h-full rounded-full bg-teal-400 transition-all duration-500" style={{ width: `${collectedPct}%` }} />
              </div>
              <p className="mt-2 text-[11px] text-teal-100/70">
                {org.paidCount} de {org.members.length} socios al corriente
              </p>
            </div>
          )}

          <div className="mt-6">
            <CompactMenu
              darkTrigger
              isDemoPesoMode={isDemoPesoMode}
              onToggleDemoPeso={() => {
                setIsDemoPesoMode((v) => {
                  const next = !v;
                  showToast('ok', next ? 'Modo Jurado ($0.01 MXN) activado.' : 'Modo Monto Real activado.');
                  return next;
                });
              }}
              peyMode={config?.peyMode}
              videoUrl="https://youtu.be/T37N61m34jE"
              githubRepoUrl={config?.githubRepoUrl}
              onReset={() => void handleReset()}
              resetting={resetting}
              onOpenHowTo={() => setLegalModal('howto')}
              onOpenCode={() => setLegalModal('code')}
              onOpenPrivacy={() => setLegalModal('privacy')}
            />
          </div>
        </div>

        <div className="border-t border-[#1E4946] pt-4 text-[11px] text-[#84A5A2]">
          {org?.name || 'Club Deportivo'} · Liquidación SPEI 24/7
        </div>
      </aside>

      {/* Main Warm Stone Canvas */}
      <main className="p-5 sm:p-10 lg:px-12">
        {loading || !org ? (
          <div className="flex h-80 items-center justify-center">
            <Loader2 className="h-7 w-7 animate-spin text-[#0F766E]" />
          </div>
        ) : (
          <div className="mx-auto max-w-5xl space-y-8">
            {/* Editorial Header */}
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="text-xs font-bold tracking-wider text-[#0F766E] uppercase">
                  Tesorería recurrente · {org.name}
                </div>
                <h1 className="font-editorial mt-1 text-4xl leading-[1.02] text-[#182322] sm:text-5xl">
                  Cobra mensualidades en 1 clic por Push CoDi®.
                </h1>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowAddModal(true)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#E5E2DA] bg-white px-4 py-2.5 text-xs font-semibold hover:border-[#0F2E2C]"
                >
                  <UserPlus className="h-3.5 w-3.5 text-[#0F766E]" />
                  Nuevo socio
                </button>
                <button
                  type="button"
                  disabled={org.pendingCount === 0 || batchCharging}
                  onClick={() => void handleBatchCharge()}
                  className="push-cta-pulse inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#0F2E2C] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#194542] disabled:opacity-40"
                >
                  {batchCharging ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5 text-teal-300" />}
                  Enviar Push masivo ({org.pendingCount})
                </button>
              </div>
            </div>

            {/* 3 Oversized Treasury KPIs */}
            <RevealSection>
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-2xl border border-[#E5E2DA] bg-white p-6">
                  <div className="text-xs text-slate-500">Recaudado este mes</div>
                  <div className="mt-1.5 text-3xl font-bold text-[#182322]">
                    ${org.totalCollectedMxn.toLocaleString('es-MX')}
                  </div>
                </div>
                <div className="rounded-2xl border border-[#E5E2DA] bg-white p-6">
                  <div className="text-xs text-slate-500">Socios al corriente</div>
                  <div className="mt-1.5 text-3xl font-bold text-[#0F766E]">
                    {paidMembersPct}% ({org.paidCount}/{org.members.length})
                  </div>
                </div>
                <div className="rounded-2xl border border-[#E5E2DA] bg-white p-6">
                  <div className="text-xs text-slate-500">Ahorro en comisiones</div>
                  <div className="mt-1.5 text-3xl font-bold text-[#182322]">
                    ${org.savedCommissionMxn.toFixed(0)} MXN
                  </div>
                </div>
              </div>
            </RevealSection>

            {/* Member Directory Ledger with Circular Initials Avatars */}
            <RevealSection delayMs={60}>
              <div className="overflow-hidden rounded-3xl border border-[#E5E2DA] bg-white shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F0EDE6] px-6 py-4">
                  <strong className="text-base">Padrón de Socios Activos</strong>
                  <span className="text-xs text-slate-500">Notificación directa a la app bancaria</span>
                </div>
                <div className="divide-y divide-[#F0EDE6]">
                  {org.members.map((m) => (
                    <div
                      key={m.id}
                      onClick={() => setSelectedMemberId(m.id)}
                      className="grid cursor-pointer grid-cols-1 items-center gap-3 px-6 py-4 transition hover:bg-[#FAF9F6] sm:grid-cols-[2fr_1fr_1fr_auto]"
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                            m.status === 'paid'
                              ? 'bg-[#E6EFEF] text-[#0F2E2C]'
                              : m.status === 'requested'
                                ? 'bg-sky-100 text-sky-900'
                                : 'bg-amber-100 text-amber-900'
                          }`}
                        >
                          {initialsOf(m.fullName)}
                        </div>
                        <div>
                          <div className="text-sm font-bold text-[#182322]">{m.fullName}</div>
                          <div className="text-xs text-slate-500">
                            {m.planLabel} · ***{m.phoneNumber.slice(-4)}
                          </div>
                        </div>
                      </div>

                      <div className="font-mono text-sm font-semibold">${m.monthlyFeeMxn.toFixed(0)} / mes</div>

                      <div>
                        {m.status === 'paid' ? (
                          <span className="text-xs font-bold text-[#0F766E]">● Al día</span>
                        ) : m.status === 'requested' ? (
                          <span className="text-xs font-bold text-sky-700">● Cobro enviado</span>
                        ) : (
                          <span className="text-xs font-bold text-amber-700">● Por vencer</span>
                        )}
                      </div>

                      <div className="flex items-center justify-end gap-2" onClick={(e) => e.stopPropagation()}>
                        {m.status === 'pending' ? (
                          <>
                            <button
                              type="button"
                              disabled={chargingRowId === m.id}
                              onClick={() => void handleQuickPushRow(m)}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-[#0F2E2C] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#194542] disabled:opacity-50"
                            >
                              <Smartphone className="h-3 w-3 text-teal-300" />
                              Cobrar Push
                            </button>
                            <button
                              type="button"
                              disabled={chargingRowId === m.id}
                              onClick={() => void handleQuickQrRow(m)}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#E5E2DA] bg-white px-3 py-1.5 text-xs font-semibold hover:border-[#0F2E2C]"
                            >
                              <QrCode className="h-3 w-3 text-[#0F766E]" />
                              QR
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setSelectedMemberId(m.id)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#E5E2DA] px-3 py-1.5 text-xs font-semibold text-[#182322]"
                          >
                            <QrCode className="h-3 w-3 text-[#0F766E]" />
                            {m.status === 'paid' ? 'Pase QR ✓' : 'Ver cobro'}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </RevealSection>

            <RevealSection delayMs={80}>
              <MemberMobilePreview
                org={org}
                selectedMember={selectedMember}
                isDemoPesoMode={isDemoPesoMode}
                onSelectMember={(id) => setSelectedMemberId(id)}
              />
            </RevealSection>

            <RevealSection delayMs={120}>
              <ProjectStorySection
                githubRepoUrl={config?.githubRepoUrl}
                onOpenCodeModal={() => setLegalModal('code')}
              />
            </RevealSection>

            {/* Required Fine-Print Footer */}
            <footer className="border-t border-[#E5E2DA] pt-6 text-xs text-slate-500">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="font-medium text-[#182322]">
                    Proyecto desarrollado para el <strong>Hackatón México 2026</strong> · Creado por{' '}
                    <strong>Kelpie Alcalá</strong>.
                  </p>
                  <p className="text-[11px]">
                    <strong>AlDía</strong> integra pagos CoDi® mediante el API de pey. No es un
                    producto oficial de pey ni de Banco de México. Socios y datos precargados son
                    ficticios para demostración.
                  </p>
                </div>
                <div className="flex items-center gap-4 font-semibold text-[#182322]">
                  <button type="button" onClick={() => setLegalModal('privacy')} className="cursor-pointer hover:underline">
                    Aviso de Privacidad
                  </button>
                  <button type="button" onClick={() => setLegalModal('howto')} className="cursor-pointer hover:underline">
                    Cómo funciona
                  </button>
                </div>
              </div>
            </footer>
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
        <LegalModal mode={legalModal} githubRepoUrl={config?.githubRepoUrl} onClose={() => setLegalModal(null)} />
      )}
    </div>
  );
}
