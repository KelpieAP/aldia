import { useEffect, useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  ExternalLink,
  Lock,
  QrCode,
  Smartphone,
} from 'lucide-react';
import type { MemberRecord, OrgDashboard } from '../../shared/types';

interface MemberMobilePreviewProps {
  org: OrgDashboard;
  selectedMember: MemberRecord | null;
  isDemoPesoMode: boolean;
  onSelectMember: (memberId: string) => void;
}

export function MemberMobilePreview({
  org,
  selectedMember,
  isDemoPesoMode,
  onSelectMember,
}: MemberMobilePreviewProps) {
  const [previewId, setPreviewId] = useState<string>(org.members[0]?.id || '');

  useEffect(() => {
    if (selectedMember) {
      setPreviewId(selectedMember.id);
    } else if (!org.members.some((m) => m.id === previewId)) {
      setPreviewId(org.members[0]?.id || '');
    }
  }, [selectedMember?.id, org.id, org.members, previewId]);

  const previewMember =
    org.members.find((m) => m.id === previewId) || org.members[0] || null;

  if (!previewMember) return null;

  const isPaid = previewMember.status === 'paid';
  const displayFee = isDemoPesoMode ? 0.01 : previewMember.monthlyFeeMxn;

  return (
    <section className="rounded-3xl border border-[#E5E2DC] bg-white p-6 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFECE6] pb-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-800">
            <Smartphone className="h-3.5 w-3.5" />
            Portal en el celular del socio
          </span>
          <h3 className="mt-0.5 font-display text-xl font-bold text-gray-900">
            Así lo recibe el socio en su celular
          </h3>
          <p className="mt-0.5 text-xs text-gray-500">
            Cada socio recibe el aviso de su mensualidad sin filas en recepción y su credencial QR
            cambia a verde al instante tras pagar.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Elegir socio para vista previa móvil"
            value={previewMember.id}
            onChange={(e) => setPreviewId(e.target.value)}
            className="cursor-pointer rounded-xl border border-[#E5E2DC] bg-[#F8F7F4] px-3 py-2 text-xs font-semibold text-gray-800 focus:border-[#102A26] focus:outline-none"
          >
            {org.members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.fullName} ({m.status === 'paid' ? 'Pagado' : m.status === 'requested' ? 'Cobro enviado' : 'Pendiente'})
              </option>
            ))}
          </select>

          <a
            href={`/?org=${encodeURIComponent(org.id)}&socio=${encodeURIComponent(previewMember.id)}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#102A26] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#193d37]"
          >
            Abrir portal móvil del socio
            <ExternalLink className="h-3.5 w-3.5 text-emerald-300" />
          </a>
        </div>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        {/* LEFT CARD: CoDi Notification received on member phone */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#E5E2DC] bg-[#F8F7F4] p-5">
          <div>
            <div className="flex items-center justify-between text-[11px] font-semibold text-gray-500">
              <span>Notificación en su teléfono</span>
              <span className="font-mono">***{previewMember.phoneNumber.slice(-4)}</span>
            </div>

            <div className="mt-3.5 rounded-2xl border border-[#E5E2DC] bg-white p-4 shadow-xs">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#102A26] text-emerald-300">
                    <BellRing className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-gray-900">CoDi® · {org.name}</p>
                    <p className="text-[11px] text-gray-500">
                      {previewMember.fullName} · {previewMember.planLabel}
                    </p>
                  </div>
                </div>
                <span className="font-display text-base font-bold text-[#102A26]">
                  ${displayFee.toFixed(2)}
                </span>
              </div>

              <p className="mt-3 text-xs leading-relaxed text-gray-600">
                {isPaid ? (
                  <>
                    Tu mensualidad de <strong>{org.billingPeriod}</strong> quedó liquidada con
                    CoDi® ($0.00 comisión). Tu pase de acceso ya está habilitado.
                  </>
                ) : previewMember.status === 'requested' ? (
                  <>
                    Tienes un cobro pendiente por <strong>${displayFee.toFixed(2)} MXN</strong> (
                    {previewMember.lastMethod === 'qr' ? 'Código QR' : 'Push en tu banco'}).
                    Autorízalo para activar tu entrada.
                  </>
                ) : (
                  <>
                    Cuota mensual lista para enviarse por Push o QR CoDi directo desde tu banco,
                    sin mandar capturas por WhatsApp.
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-gray-500">
              {isDemoPesoMode && previewMember.monthlyFeeMxn > 0.01
                ? `Demo $0.01 MXN (cuota real $${previewMember.monthlyFeeMxn.toFixed(0)} MXN)`
                : `Cuota: $${previewMember.monthlyFeeMxn.toFixed(2)} MXN`}
            </span>
            <button
              type="button"
              onClick={() => onSelectMember(previewMember.id)}
              className="cursor-pointer rounded-xl border border-[#102A26] bg-white px-3 py-1.5 text-xs font-bold text-[#102A26] transition hover:bg-[#102A26] hover:text-white"
            >
              {isPaid ? 'Ver pase / probar lector' : 'Cobrar o simular aquí'}
            </button>
          </div>
        </div>

        {/* RIGHT CARD: Wallet-style Digital Credential */}
        <div
          className={`flex flex-col justify-between rounded-2xl p-5 transition-all ${
            isPaid
              ? 'bg-gradient-to-br from-[#102A26] via-[#133B34] to-[#065F46] text-white shadow-lg'
              : 'border border-dashed border-gray-300 bg-[#FAF9F5] text-gray-700'
          }`}
        >
          <div className="flex items-center justify-between">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${
                isPaid ? 'bg-emerald-400/20 text-emerald-200' : 'bg-amber-100 text-amber-800'
              }`}
            >
              {isPaid ? <CheckCircle2 className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
              {isPaid ? `ACTIVO · ${org.billingPeriod}` : 'ACCESO RESTRINGIDO'}
            </span>
            <span
              className={`font-mono text-xs font-semibold ${
                isPaid ? 'text-emerald-200' : 'text-gray-500'
              }`}
            >
              {previewMember.accessCode || 'SIN PASE'}
            </span>
          </div>

          <div className="mt-4 flex items-center gap-4">
            {isPaid && previewMember.accessPassQrDataUrl ? (
              <img
                src={previewMember.accessPassQrDataUrl}
                alt="Credencial QR del socio"
                className="h-24 w-24 shrink-0 rounded-2xl bg-white p-1.5 shadow-sm"
              />
            ) : (
              <div className="flex h-24 w-24 shrink-0 flex-col items-center justify-center rounded-2xl border border-dashed border-gray-300 bg-white text-gray-400">
                <QrCode className="h-8 w-8" />
                <span className="mt-1 text-[9px] font-semibold">Pase QR</span>
              </div>
            )}

            <div className="min-w-0">
              <p className={`truncate text-base font-bold ${isPaid ? 'text-white' : 'text-gray-900'}`}>
                {previewMember.fullName}
              </p>
              <p className={`text-xs ${isPaid ? 'text-emerald-100/80' : 'text-gray-600'}`}>
                {previewMember.planLabel} · {org.name}
              </p>
              <p
                className={`mt-1.5 text-[11px] font-medium ${
                  isPaid ? 'text-emerald-200' : 'text-gray-500'
                }`}
              >
                {isPaid
                  ? 'Entrada habilitada al escanear en recepción o torniquete'
                  : 'Se activa automáticamente en cuanto se liquida la mensualidad'}
              </p>
            </div>
          </div>

          <div
            className={`mt-4 flex items-center justify-between border-t pt-3 text-[11px] ${
              isPaid ? 'border-white/15 text-emerald-100/80' : 'border-gray-200 text-gray-500'
            }`}
          >
            <span>Conciliación automática vía pey</span>
            <span>$0.00 comisión bancaria</span>
          </div>
        </div>
      </div>
    </section>
  );
}
