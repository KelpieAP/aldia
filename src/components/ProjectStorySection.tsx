import {
  CalendarClock,
  CheckCircle2,
  Code2,
  FileSpreadsheet,
  KeyRound,
  MessageSquareWarning,
  ScanBarcode,
  Sparkles,
} from 'lucide-react';

interface ProjectStorySectionProps {
  githubRepoUrl?: string;
  onOpenCodeModal: () => void;
}

export function ProjectStorySection({ githubRepoUrl, onOpenCodeModal }: ProjectStorySectionProps) {
  return (
    <section className="space-y-6 pt-2">
      <details className="group rounded-3xl border border-black/10 bg-white/85 px-6 py-4 shadow-2xs">
        <summary className="flex cursor-pointer list-none items-center justify-between text-xs font-semibold text-neutral-600 select-none">
          <span>Historia, arquitectura y próximos pasos del proyecto</span>
          <span className="rounded-full bg-neutral-100 px-3 py-1 text-[11px] font-bold text-neutral-700 group-open:hidden">Ver detalles</span>
          <span className="hidden rounded-full bg-neutral-100 px-3 py-1 text-[11px] font-bold text-neutral-700 group-open:inline">Ocultar</span>
        </summary>
        <div className="mt-6 space-y-10">
      {/* Block A: Why AlDía exists */}
      <div className="rounded-3xl border border-[#E5E2DC] bg-white p-6 shadow-xs">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#102A26] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
          ¿Por qué nace AlDía?
        </span>
        <h3 className="mt-3 font-display text-2xl font-bold text-gray-900">
          Cobrar mensualidades sin perseguir recibos en WhatsApp ni pagar comisiones.
        </h3>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-gray-600">
          Gimnasios de barrio, academias de baile y condominios pierden horas cada inicio de mes
          pidiendo comprobantes de transferencia sin referencia. <strong>AlDía</strong> conecta la
          cobranza CoDi® de <strong>pey</strong> directo al pase QR de entrada.
        </p>

        <div className="mt-5 grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-[#EFECE6] bg-[#FAF9F5] p-4">
            <MessageSquareWarning className="h-5 w-5 text-amber-700" />
            <h4 className="mt-2.5 text-sm font-bold text-gray-900">
              Cobranza manual por WhatsApp
            </h4>
            <p className="mt-1 text-xs leading-relaxed text-gray-600">
              Administradores persiguiendo uno por uno a decenas de socios y vecinos cada día 1 del
              mes.
            </p>
          </div>

          <div className="rounded-2xl border border-[#EFECE6] bg-[#FAF9F5] p-4">
            <ScanBarcode className="h-5 w-5 text-[#102A26]" />
            <h4 className="mt-2.5 text-sm font-bold text-gray-900">
              Comprobantes sin referencia
            </h4>
            <p className="mt-1 text-xs leading-relaxed text-gray-600">
              Transferencias SPEI de cuentas de familiares, montos incompletos o capturas editadas
              que obligan a revisar el estado de cuenta a mano.
            </p>
          </div>

          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/55 p-4">
            <CheckCircle2 className="h-5 w-5 text-emerald-700" />
            <h4 className="mt-2.5 text-sm font-bold text-gray-900">
              Cobro Push/QR + Pase QR vivo
            </h4>
            <p className="mt-1 text-xs leading-relaxed text-gray-600">
              Un clic envía el cobro CoDi a $0 comisión y, al confirmarse, habilita
              automáticamente el pase QR y el lector en puerta.
            </p>
          </div>
        </div>
      </div>

      {/* Block B: Roadmap */}
      <div className="rounded-3xl border border-[#E5E2DC] bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-800">
              <Sparkles className="h-3.5 w-3.5" />
              Próximas actualizaciones
            </span>
            <h4 className="mt-1 font-display text-xl font-bold text-gray-900">
              Siguiente etapa para clubes, escuelas y residenciales
            </h4>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-bold text-emerald-900">
              <span className="h-2 w-2 rounded-full bg-emerald-600" />
              Hoy en vivo: Cobros CoDi® reales + Pase QR + lector de acceso
            </span>
            {githubRepoUrl ? (
              <a
                href={githubRepoUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#EFECE6] px-3.5 py-1.5 text-xs font-bold text-gray-900 hover:bg-[#E5E2DC]"
              >
                <Code2 className="h-3.5 w-3.5 text-[#102A26]" />
                Ver el código
              </a>
            ) : (
              <button
                type="button"
                onClick={onOpenCodeModal}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#EFECE6] px-3.5 py-1.5 text-xs font-bold text-gray-900 hover:bg-[#E5E2DC]"
              >
                <Code2 className="h-3.5 w-3.5 text-[#102A26]" />
                Ver el código
              </button>
            )}
          </div>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-[#EFECE6] bg-[#FAF9F5] p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-gray-900">
              <CalendarClock className="h-4 w-4 text-emerald-700" />
              Cobranza programada el día 1
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-gray-600">
              Disparo automático de solicitudes CoDi Push cada corte mensual y recordatorio al día 5.
            </p>
          </div>

          <div className="rounded-2xl border border-[#EFECE6] bg-[#FAF9F5] p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-gray-900">
              <KeyRound className="h-4 w-4 text-emerald-700" />
              Torniquetes y chapas inteligentes
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-gray-600">
              Conexión directa del endpoint de validación a relevadores de acceso y lectores QR
              físicos.
            </p>
          </div>

          <div className="rounded-2xl border border-[#EFECE6] bg-[#FAF9F5] p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-gray-900">
              <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
              Reportes contables y pólizas
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-gray-600">
              Descarga mensual en Excel/CSV con folio CoDi, fecha exacta de depósito y adeudos.
            </p>
          </div>
        </div>
      </div>
        </div>
      </details>
    </section>
  );
}
