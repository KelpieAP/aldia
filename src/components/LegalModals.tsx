import { useEffect } from 'react';
import { Code2, ExternalLink, X } from 'lucide-react';

interface LegalModalProps {
  mode: 'privacy' | 'howto' | 'code';
  githubRepoUrl?: string;
  onClose: () => void;
}

export function LegalModal({ mode, githubRepoUrl, onClose }: LegalModalProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-[90] flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
      <div className="relative max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-[#E5E2DC] bg-white p-6 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar"
          className="sticky top-0 float-right cursor-pointer rounded-full border border-[#E5E2DC] bg-[#F8F7F4] p-1.5 text-gray-600 hover:bg-gray-200"
        >
          <X className="h-4 w-4" />
        </button>

        {mode === 'privacy' ? (
          <div className="space-y-3 text-xs leading-relaxed text-gray-600">
            <h3 className="font-display text-2xl font-bold text-gray-900">
              Aviso de Privacidad · AlDía
            </h3>
            <p>
              De conformidad con la Ley Federal de Protección de Datos Personales en Posesión de
              los Particulares (LFPDPPP), <strong>AlDía</strong> informa que los datos registrados
              (nombre del socio/residente, plan o unidad y número telefónico a 10 dígitos) se
              emplean exclusivamente para enviar solicitudes de cobro CoDi®, conciliar su
              mensualidad y habilitar su Pase QR digital de acceso.
            </p>
            <p>
              Los pagos se transfieren directamente a la cuenta del negocio/administración mediante
              el API de <strong>pey</strong> y la red <strong>CoDi®</strong> de Banco de México.
              AlDía no almacena contraseñas bancarias ni números de tarjeta.
            </p>
            <p>
              Los nombres, teléfonos y establecimientos precargados son ficticios con fines de
              demostración en el Hackatón México 2026.
            </p>
            <p>
              <strong>Sin custodia de fondos:</strong> los cobros se liquidan directamente de cuenta a cuenta vía <strong>Banxico CoDi® / SPEI</strong> mediante la API de <strong>pey</strong> ($0.00 comisión bancaria), conforme a los lineamientos de interoperabilidad CoDi® y cumplimiento LFPDPPP.
            </p>
            <p>
              <strong>Analítica anónima de usabilidad:</strong> utilizamos Microsoft Clarity con enmascaramiento estricto de campos únicamente para analizar navegación y mejorar la experiencia de la demostración; nunca se capturan números telefónicos, RFC, CLABE ni datos bancarios.
            </p>
          </div>
        ) : mode === 'code' ? (
          <div className="space-y-4 text-xs leading-relaxed text-gray-600">
            <div className="flex items-center gap-2 text-emerald-800">
              <Code2 className="h-4 w-4" />
              <span className="text-[11px] font-bold uppercase tracking-wider">
                Arquitectura técnica · AlDía
              </span>
            </div>
            <h3 className="font-display text-2xl font-bold text-gray-900">
              Cómo está construido AlDía
            </h3>
            <div className="space-y-2.5">
              <div className="rounded-2xl border border-[#E5E2DC] bg-[#F8F7F4] p-3.5">
                <p className="font-bold text-gray-900">1. Cobranza individual y en lote</p>
                <p className="mt-1">
                  Envía solicitudes bancarias reales por{' '}
                  <code className="font-mono">POST /codi/pn</code> (Push) y{' '}
                  <code className="font-mono">POST /codi/qr</code> (QR) directo desde el padrón de
                  socios o residentes.
                </p>
              </div>
              <div className="rounded-2xl border border-[#E5E2DC] bg-[#F8F7F4] p-3.5">
                <p className="font-bold text-gray-900">2. Conciliación con idempotencia atómica</p>
                <p className="mt-1">
                  Verifica firmas <code className="font-mono">standardwebhooks</code> sobre el
                  cuerpo exacto del request y registra transacciones únicas en SQLite para bloquear
                  reintentos duplicados.
                </p>
              </div>
              <div className="rounded-2xl border border-[#E5E2DC] bg-[#F8F7F4] p-3.5">
                <p className="font-bold text-gray-900">3. Control de acceso y Pase QR vivo</p>
                <p className="mt-1">
                  Al recibir el pago, activa el código QR del socio y responde en{' '}
                  <code className="font-mono">GET /api/members/:id/validate-access</code> para el
                  lector de entrada en puerta.
                </p>
              </div>
            </div>
            {githubRepoUrl ? (
              <a
                href={githubRepoUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#102A26] py-3 text-xs font-bold text-white hover:bg-[#193d37]"
              >
                Abrir repositorio en GitHub
                <ExternalLink className="h-3.5 w-3.5 text-emerald-300" />
              </a>
            ) : (
              <p className="rounded-xl border border-dashed border-gray-300 bg-[#F8F7F4] px-3 py-2 text-[11px] text-gray-500">
                Stack: React 19 + Vite + Tailwind + Express + SQLite (Node 24). Agrega{' '}
                <code className="font-mono">GITHUB_REPO_URL</code> en Render para enlazar directo al
                repositorio público.
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-4 text-xs leading-relaxed text-gray-600">
            <h3 className="font-display text-2xl font-bold text-gray-900">
              ¿Cómo funciona AlDía?
            </h3>
            <div className="space-y-3">
              <div className="rounded-2xl border border-[#E5E2DC] bg-[#F8F7F4] p-3.5">
                <p className="font-bold text-gray-900">
                  1. Cobra mensualidades en 1 clic por CoDi Push (/codi/pn)
                </p>
                <p className="mt-1">
                  El gimnasio, academia o condominio ya tiene el celular de sus socios. Con un clic
                  envía el cobro directo a su app bancaria (individual o a todos los pendientes).
                </p>
              </div>
              <div className="rounded-2xl border border-[#E5E2DC] bg-[#F8F7F4] p-3.5">
                <p className="font-bold text-gray-900">
                  2. Cero capturas de pantalla por WhatsApp
                </p>
                <p className="mt-1">
                  En cuanto el socio acepta en su banco ($0 comisión), el webhook verificado (con
                  idempotencia) marca su fila como <strong>Al corriente</strong> automáticamente.
                </p>
              </div>
              <div className="rounded-2xl border border-[#E5E2DC] bg-[#F8F7F4] p-3.5">
                <p className="font-bold text-gray-900">
                  3. Activación automática del Pase QR de acceso
                </p>
                <p className="mt-1">
                  El pase cambia de <em>Acceso restringido</em> a <em>Pase activo</em> con código
                  QR verificable en el lector de entrada.
                </p>
              </div>
            </div>
          </div>
        )}
        <div className="mt-5 flex justify-end border-t border-black/10 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
