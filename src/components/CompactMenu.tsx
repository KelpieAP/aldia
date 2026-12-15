import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Code2, HelpCircle, Menu, Play, RotateCcw, ShieldCheck } from 'lucide-react';

interface CompactMenuProps {
  isDemoPesoMode: boolean;
  onToggleDemoPeso: () => void;
  peyMode?: string;
  videoUrl: string;
  githubRepoUrl?: string;
  onReset?: () => void;
  resetting?: boolean;
  onOpenHowTo: () => void;
  onOpenCode: () => void;
  onOpenPrivacy: () => void;
  darkTrigger?: boolean;
}

export function CompactMenu({
  isDemoPesoMode,
  onToggleDemoPeso,
  peyMode,
  videoUrl,
  githubRepoUrl,
  onReset,
  resetting,
  onOpenHowTo,
  onOpenCode,
  onOpenPrivacy,
  darkTrigger = false,
}: CompactMenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onClick = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onClick);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onClick);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className={`inline-flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
          darkTrigger
            ? 'w-full border-[#1E4946] bg-[#194542] text-white hover:bg-[#1E4E4A]'
            : 'border-[#E5E2DA] bg-white text-[#182322] hover:bg-[#ECEAE3]'
        }`}
      >
        <span className="inline-flex items-center gap-1.5">
          <Menu className="h-3.5 w-3.5" />
          <span>Menú</span>
        </span>
        <ChevronDown className={`h-3.5 w-3.5 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div
          className={`absolute z-50 mt-2 w-64 rounded-2xl border border-[#E5E2DA] bg-white p-2 text-[#182322] shadow-xl ${
            darkTrigger ? 'left-0' : 'right-0'
          }`}
        >
          <button
            type="button"
            onClick={onToggleDemoPeso}
            className="flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-semibold hover:bg-[#F5F4F0]"
          >
            <span className="flex flex-col text-left leading-tight">
              <span>Modo Jurado ($0.01 MXN)</span>
              <span className="text-[10px] font-normal opacity-70">QR/Push real sin registro</span>
            </span>
            <span
              className={`shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-bold ${
                isDemoPesoMode ? 'bg-teal-100 text-[#0F766E]' : 'bg-stone-100 text-stone-600'
              }`}
            >
              {isDemoPesoMode ? 'Activo' : 'Monto real'}
            </span>
          </button>

          {peyMode && (
            <div className="flex items-center justify-between rounded-xl px-3 py-1.5 text-[11px] text-slate-500">
              <span>Red CoDi® / pey</span>
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#182322]">
                <span className={`h-1.5 w-1.5 rounded-full ${peyMode === 'production' ? 'bg-emerald-600' : 'bg-amber-500'}`} />
                {peyMode === 'production' ? 'Producción en vivo' : 'Sandbox'}
              </span>
            </div>
          )}

          {onReset && (
            <>
              <div className="my-1.5 border-t border-[#E5E2DA]" />
              <button
                type="button"
                disabled={resetting}
                onClick={() => {
                  setOpen(false);
                  onReset();
                }}
                className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium hover:bg-[#F5F4F0] disabled:opacity-50"
              >
                <RotateCcw className={`h-3.5 w-3.5 text-[#0F766E] ${resetting ? 'animate-spin' : ''}`} />
                <span>Reiniciar padrón demo</span>
              </button>
            </>
          )}

          <div className="my-1.5 border-t border-[#E5E2DA]" />

          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onOpenHowTo();
            }}
            className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium hover:bg-[#F5F4F0]"
          >
            <HelpCircle className="h-3.5 w-3.5 text-[#0F766E]" />
            <span>Cómo funciona</span>
          </button>

          <a
            href={videoUrl}
            target="_blank"
            rel="noreferrer"
            onClick={() => setOpen(false)}
            className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium hover:bg-[#F5F4F0]"
          >
            <Play className="h-3.5 w-3.5 text-[#0F766E]" />
            <span>Video Demo (YouTube)</span>
          </a>

          {githubRepoUrl ? (
            <a
              href={githubRepoUrl}
              target="_blank"
              rel="noreferrer"
              onClick={() => setOpen(false)}
              className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium hover:bg-[#F5F4F0]"
            >
              <Code2 className="h-3.5 w-3.5 text-[#0F766E]" />
              <span>Ver el código</span>
            </a>
          ) : (
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onOpenCode();
              }}
              className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium hover:bg-[#F5F4F0]"
            >
              <Code2 className="h-3.5 w-3.5 text-[#0F766E]" />
              <span>Ver el código</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onOpenPrivacy();
            }}
            className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium hover:bg-[#F5F4F0]"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-[#0F766E]" />
            <span>Aviso de Privacidad</span>
          </button>
        </div>
      )}
    </div>
  );
}
