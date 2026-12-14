import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  Lock,
  Printer,
  QrCode,
  ScanLine,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import type {
  MemberRecord,
  OrgDashboard,
  PeyMethod,
  SystemConfigStatus,
} from '../../shared/types';
import { ReceiptModal } from './ReceiptModal';

interface MemberDrawerProps {
  member: MemberRecord;
  org: OrgDashboard;
  config: SystemConfigStatus | null;
  isDemoPesoMode: boolean;
  standalone?: boolean;
  onRefreshOrg: (org: OrgDashboard) => void;
  onNotice: (type: 'ok' | 'err', msg: string) => void;
  onClose?: () => void;
}

export function MemberDrawer({
  member,
  org,
  config,
  isDemoPesoMode,
  standalone = false,
  onRefreshOrg,
  onNotice,
  onClose,
}: MemberDrawerProps) {
  const [phoneInput, setPhoneInput] = useState(member.phoneNumber);
  const [method, setMethod] = useState<PeyMethod>(member.lastMethod || 'pn');
  const [charging, setCharging] = useState(false);
  const [confirmingSandbox, setConfirmingSandbox] = useState(false);
  const [testingIdemp, setTestingIdemp] = useState(false);
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [gateCheck, setGateCheck] = useState<{ allowed: boolean; reason: string } | null>(null);
  const [checkingGate, setCheckingGate] = useState(false);
  const [pushError, setPushError] = useState<string | null>(null);

  useEffect(() => {
    setPhoneInput(member.phoneNumber);
    setMethod(member.lastMethod || 'pn');
    setGateCheck(null);
    setPushError(null);
  }, [member.id, member.phoneNumber, member.lastMethod]);

  // Poll pey transaction status in production when waiting for payment
  useEffect(() => {
    if (member.status !== 'requested' || config?.peyMode !== 'production') return;

    const timer = setInterval(async () => {
      try {
        const res = await fetch(`/api/members/${member.id}/check-status`, { method: 'POST' });
        if (!res.ok) return;
        const data = (await res.json()) as { paid?: boolean; org?: OrgDashboard };
        if (data.paid && data.org) onRefreshOrg(data.org);
      } catch {
        // ignore transient poll errors
      }
    }, 4000);

    return () => clearInterval(timer);
  }, [member.id, member.status, config?.peyMode, onRefreshOrg]);

  const handleCharge = async (overrideMethod?: PeyMethod) => {
    const chosen = overrideMethod || method;
    setCharging(true);
    setPushError(null);
    try {
      const res = await fetch(`/api/members/${member.id}/charge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          peyMethod: chosen,
          phoneNumber: phoneInput,
          isDemoPesoMode,
        }),
      });
      const data = (await res.json()) as { org?: OrgDashboard; error?: string };
      if (!res.ok) throw new Error(data.error || 'No se pudo enviar el cobro CoDi');
      if (data.org) onRefreshOrg(data.org);
      onNotice(
        'ok',
        chosen === 'pn'
          ? `Push CoDi enviado a ${member.fullName}`
          : `Código QR CoDi generado para ${member.fullName}`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error enviando cobro CoDi';
      if (chosen === 'pn') {
        setPushError(msg);
      } else {
        onNotice('err', msg);
      }
    } finally {
      setCharging(false);
    }
  };

  const handleDemoConfirm = async () => {
    setConfirmingSandbox(true);
    try {
      const res = await fetch(`/api/members/${member.id}/demo-confirm`, { method: 'POST' });
      const data = (await res.json()) as { org?: OrgDashboard; error?: string };
      if (!res.ok) throw new Error(data.error || 'Error confirmando pago');
      if (data.org) onRefreshOrg(data.org);
    } catch (err) {
      onNotice('err', err instanceof Error ? err.message : 'Error confirmando pago');
    } finally {
      setConfirmingSandbox(false);
    }
  };

  const handleValidateGate = async () => {
    setCheckingGate(true);
    try {
      const res = await fetch(`/api/members/${member.id}/validate-access`);
      const data = (await res.json()) as { allowed: boolean; reason: string };
      setGateCheck(data);
    } finally {
      setCheckingGate(false);
    }
  };

  const handleTestIdempotency = async () => {
    setTestingIdemp(true);
    try {
      const res = await fetch(`/api/members/${member.id}/test-idempotency`, { method: 'POST' });
      const data = (await res.json()) as { org?: OrgDashboard };
      if (data.org) onRefreshOrg(data.org);
    } finally {
      setTestingIdemp(false);
    }
  };

  const isPaid = member.status === 'paid';
  const amountToCharge = isDemoPesoMode ? 0.01 : member.monthlyFeeMxn;

  const content = (
    <div className="flex h-full flex-col justify-between">
      <div className="space-y-5 p-6">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">
              {org.name} · {org.billingPeriod}
            </p>
            <h3 className="mt-0.5 font-display text-2xl font-bold text-gray-900">
              {member.fullName}
            </h3>
            <p className="text-xs text-gray-500">
              {member.planLabel} · Cuota ${member.monthlyFeeMxn.toFixed(2)} MXN
            </p>
          </div>
          {!standalone && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar panel"
              className="no-print cursor-pointer rounded-full border border-[#E5E2DC] bg-[#F8F7F4] p-1.5 text-gray-600 hover:bg-gray-200"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* DIGITAL ACCESS PASS CARD (Apple Wallet style) */}
        <div
          className={`relative overflow-hidden rounded-3xl p-5 transition-all ${
            isPaid
              ? 'bg-gradient-to-br from-[#102A26] via-[#133B34] to-[#065F46] text-white shadow-xl'
              : 'border border-dashed border-gray-300 bg-[#F8F7F4] text-gray-700'
          }`}
        >
          <div className="flex items-center justify-between">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${
                isPaid ? 'bg-emerald-400/20 text-emerald-200' : 'bg-amber-100 text-amber-800'
              }`}
            >
              {isPaid ? <CheckCircle2 className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
              {isPaid ? `Pase activo · ${org.billingPeriod}` : 'Acceso restringido'}
            </span>
            {member.accessCode && (
              <span className="font-mono text-xs font-semibold text-emerald-200">
                {member.accessCode}
              </span>
            )}
          </div>

          {isPaid && member.accessPassQrDataUrl ? (
            <div className="mt-4 flex items-center gap-4">
              <img
                src={member.accessPassQrDataUrl}
                alt="Pase QR de acceso"
                className="h-24 w-24 rounded-2xl bg-white p-1.5 shadow-sm"
              />
              <div className="text-xs">
                <p className="font-bold text-white">{member.fullName}</p>
                <p className="mt-0.5 text-emerald-100/80">{member.planLabel}</p>
                <p className="mt-2 font-mono text-[10px] text-emerald-200">
                  Liquidado vía CoDi® ($0 comisión)
                </p>
              </div>
            </div>
          ) : (
            <div className="mt-4 text-xs text-gray-500">
              El <strong>Pase QR de entrada</strong> se activa automáticamente en cuanto el socio
              aprueba su mensualidad por CoDi.
            </div>
          )}
        </div>

        {/* GATE / DOOR CHECK-IN SIMULATOR */}
        <div className="no-print rounded-2xl border border-[#E5E2DC] bg-[#F8F7F4] p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ScanLine className="h-4 w-4 text-[#102A26]" />
              <span className="text-xs font-bold text-gray-900">Lector de acceso en puerta</span>
            </div>
            <button
              type="button"
              onClick={() => void handleValidateGate()}
              disabled={checkingGate}
              className="cursor-pointer rounded-xl border border-[#E5E2DC] bg-white px-3 py-1.5 text-[11px] font-semibold text-gray-800 hover:border-[#102A26]"
            >
              {checkingGate ? 'Validando...' : 'Escanear entrada'}
            </button>
          </div>
          {gateCheck && (
            <p
              className={`mt-2.5 rounded-xl px-3 py-2 font-mono text-[11px] font-semibold ${
                gateCheck.allowed
                  ? 'bg-emerald-100 text-emerald-900'
                  : 'bg-rose-100 text-rose-900'
              }`}
            >
              {gateCheck.reason}
            </p>
          )}
        </div>

        {/* PAYMENT CONTROLS (WHEN NOT PAID) */}
        {!isPaid ? (
          <div className="space-y-3 rounded-2xl border border-[#E5E2DC] bg-white p-4">
            <div className="flex items-baseline justify-between">
              <span className="text-xs font-bold text-gray-900">Cobrar mensualidad vía CoDi</span>
              <span className="font-display text-xl font-bold text-[#102A26]">
                ${amountToCharge.toFixed(2)} MXN
              </span>
            </div>
            {isDemoPesoMode && member.monthlyFeeMxn > 0.01 && (
              <p className="text-[11px] text-emerald-700">
                Modo Demo $0.01 MXN activo (cuota real ${member.monthlyFeeMxn.toFixed(2)} MXN).
              </p>
            )}

            <div className="flex rounded-xl border border-[#E5E2DC] bg-[#F8F7F4] p-1">
              <button
                type="button"
                onClick={() => setMethod('pn')}
                className={`flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold ${
                  method === 'pn' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500'
                }`}
              >
                <Smartphone className="h-3.5 w-3.5 text-emerald-700" />
                Cobro Push CoDi®
              </button>
              <button
                type="button"
                onClick={() => setMethod('qr')}
                className={`flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold ${
                  method === 'qr' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500'
                }`}
              >
                <QrCode className="h-3.5 w-3.5 text-emerald-700" />
                Código QR CoDi®
              </button>
            </div>

            {method === 'pn' && (
              <input
                type="tel"
                maxLength={14}
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="Celular 10 dígitos"
                className="w-full rounded-xl border border-[#E5E2DC] bg-[#F8F7F4] px-3 py-2 font-mono text-xs text-gray-900 focus:border-[#102A26] focus:outline-none"
              />
            )}

            <button
              type="button"
              disabled={charging}
              onClick={() => void handleCharge()}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#102A26] py-3 text-xs font-bold text-white transition hover:bg-[#193d37] disabled:opacity-50"
            >
              {charging && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {method === 'pn' ? 'Enviar cobro Push al celular' : 'Generar código QR CoDi'}
            </button>

            {pushError && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-900">
                <p className="font-semibold">No se pudo enviar el Push ({pushError}).</p>
                <p className="mt-0.5 text-amber-800">
                  Verifica que el celular tenga 10 dígitos y CoDi activo en su banco, o cobra con QR:
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setMethod('qr');
                    void handleCharge('qr');
                  }}
                  className="mt-2 inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#102A26] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#193d37]"
                >
                  <QrCode className="h-3 w-3 text-emerald-300" />
                  Generar Código QR CoDi en su lugar
                </button>
              </div>
            )}

            {member.status === 'requested' && (
              <div className="mt-3 rounded-xl border border-sky-200 bg-sky-50/70 p-3 text-center">
                {member.lastMethod === 'qr' && member.peyQrDataUrl ? (
                  <>
                    <img
                      src={member.peyQrDataUrl}
                      alt="QR CoDi"
                      className="mx-auto h-36 w-36 rounded-xl border border-[#E5E2DC] bg-white p-1.5"
                    />
                    <p className="mt-2 text-[11px] font-medium text-sky-900">
                      QR CoDi listo · Ref {member.numRef}
                    </p>
                  </>
                ) : (
                  <p className="text-[11px] font-medium text-sky-900">
                    Push enviado al ***{member.phoneNumber.slice(-4)} · Esperando aprobación bancaria...
                  </p>
                )}

                <button
                  type="button"
                  disabled={confirmingSandbox}
                  onClick={() => void handleDemoConfirm()}
                  className="mt-2.5 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-emerald-600 bg-emerald-50 py-2.5 text-xs font-bold text-emerald-900 hover:bg-emerald-100 disabled:opacity-50"
                >
                  {confirmingSandbox ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
                  )}
                  Simular pago (vista rápida)
                </button>
                <p className="mt-1.5 text-[10px] text-sky-900/75">
                  Opcional si no tienes tu app bancaria a la mano · El cobro CoDi real sigue activo.
                </p>
              </div>
            )}
          </div>
        ) : (
          <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E5E2DC] bg-[#F8F7F4] p-3.5 text-xs">
            <button
              type="button"
              onClick={() => setShowReceiptModal(true)}
              className="flex cursor-pointer items-center gap-1.5 font-semibold text-gray-800 hover:underline"
            >
              <Printer className="h-3.5 w-3.5" />
              Imprimir pase
            </button>
            <button
              type="button"
              onClick={() => void handleTestIdempotency()}
              disabled={testingIdemp}
              className="flex cursor-pointer items-center gap-1 rounded-full border border-[#E5E2DC] bg-white px-3 py-1 text-[11px] font-semibold text-gray-700 hover:border-[#102A26]"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
              {testingIdemp ? 'Probando...' : `Anti-duplicado (${member.idempotencyBlocked})`}
            </button>
          </div>
        )}
      </div>
      {showReceiptModal && (
        <ReceiptModal
          onClose={() => setShowReceiptModal(false)}
          accentColor="#0F2E2C"
          badgeText="MENSUALIDAD AL DÍA · CODI® $0 COMISIÓN"
          title={org.name}
          subtitle={`${org.category} · ${org.billingPeriod}`}
          folio={member.accessCode || member.numRef}
          rows={[
            { label: 'Socio', value: member.fullName, bold: true },
            { label: 'Plan', value: member.planLabel },
            { label: 'Código de acceso', value: member.accessCode || 'ACTIVO' },
            { label: 'Comisión bancaria', value: '$0.00 MXN' },
          ]}
          totalLabel="Mensualidad pagada con CoDi®"
          totalValue={`$${member.monthlyFeeMxn.toFixed(2)} MXN`}
          demoNote={
            member.chargedAmountMxn === 0.01
              ? 'Modo Demo Jurado: cobro real enviado a Banxico CoDi® por $0.01 MXN'
              : undefined
          }
          qrDataUrl={member.accessQrDataUrl}
          qrCaption="Pase QR de acceso al club"
        />
      )}
    </div>
  );

  if (standalone) return content;

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/35 backdrop-blur-xs">
      <div className="h-full w-full max-w-md overflow-y-auto border-l border-[#E5E2DC] bg-white shadow-2xl">
        {content}
      </div>
    </div>
  );
}
