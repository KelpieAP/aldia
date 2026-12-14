import { useState } from 'react';
import { Activity, ArrowRight, ShieldCheck, Sparkles, Zap } from 'lucide-react';

export function LiveEngineShowcase() {
  const [volume, setVolume] = useState<number>(65);
  const [ticket, setTicket] = useState<number>(2200);

  const monthlyGross = volume * ticket;
  const monthlySavings = Math.round(monthlyGross * 0.0406);
  const annualSavings = monthlySavings * 12;

  return (
    <section id="motor-codi" className="mt-8">
      <div className="overflow-hidden rounded-3xl border border-[#DDD9CE] bg-[#ECEAE3] p-6 text-[#182322] shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DDD9CE] pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-white px-3 py-1 text-[11px] font-bold text-[#0F766E]">
              <span className="h-2 w-2 rounded-full bg-emerald-600" />
              Red CoDi® Banxico / SPEI 24/7
            </span>
            <span className="rounded-full border border-[#DDD9CE] bg-white/70 px-3 py-1 text-[11px] font-semibold text-slate-600">
              Clubes, Gimnasios &amp; Academias
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-slate-600">
            <span className="inline-flex items-center gap-1">
              <Zap className="h-3.5 w-3.5 text-[#0F766E]" /> Liquidación &lt; 3 seg
            </span>
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5 text-[#0F766E]" /> $0 contracargos
            </span>
          </div>
        </div>

        <div className="mt-6">
          <p className="mb-3 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#0F766E]">
            <Activity className="h-3.5 w-3.5" />
            Motor CoDi® Clubes
          </p>
          <div className="grid items-center gap-3 md:grid-cols-7">
            <div className="rounded-2xl border border-[#E5E2DA] bg-white p-3.5">
              <div className="text-[10px] font-bold uppercase text-[#0F766E]">1. Padrón</div>
              <div className="mt-1 text-xs font-bold">Cuota mensual</div>
              <div className="mt-0.5 text-[11px] text-slate-500">1 clic por socio</div>
            </div>
            <div className="hidden items-center px-1 md:flex">
              <div className="flow-track w-full"><div className="flow-dot" /></div>
            </div>
            <div className="rounded-2xl border border-[#E5E2DA] bg-white p-3.5">
              <div className="text-[10px] font-bold uppercase text-[#0F766E]">2. API pey</div>
              <div className="mt-1 text-xs font-bold">Push / QR</div>
              <div className="mt-0.5 text-[11px] text-slate-500">Al celular del socio</div>
            </div>
            <div className="hidden items-center px-1 md:flex">
              <div className="flow-track w-full"><div className="flow-dot" style={{ animationDelay: '0.7s' }} /></div>
            </div>
            <div className="rounded-2xl border border-[#E5E2DA] bg-white p-3.5">
              <div className="text-[10px] font-bold uppercase text-[#0F766E]">3. Banxico</div>
              <div className="mt-1 text-xs font-bold">SPEI $0.00</div>
              <div className="mt-0.5 text-[11px] text-slate-500">Sin domiciliación</div>
            </div>
            <div className="hidden items-center px-1 md:flex">
              <div className="flow-track w-full"><div className="flow-dot" style={{ animationDelay: '1.4s' }} /></div>
            </div>
            <div className="rounded-2xl border border-teal-300 bg-teal-50 p-3.5">
              <div className="text-[10px] font-bold uppercase text-[#0F766E]">4. Acceso</div>
              <div className="mt-1 text-xs font-bold">Pase QR activo ✓</div>
              <div className="mt-0.5 text-[11px] text-teal-800">Conciliado en vivo</div>
            </div>
          </div>
        </div>

        <div className="mt-6 grid gap-5 rounded-2xl border border-[#E5E2DA] bg-white p-5 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-7">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#0F766E]">
              <Sparkles className="h-3.5 w-3.5" />
              Simulador de ahorro vs domiciliación con tarjeta (4.06% IVA incl.)
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs text-slate-600">
                <span className="flex justify-between">
                  <span>Socios activos</span>
                  <strong className="text-[#182322]">{volume}</strong>
                </span>
                <input
                  type="range"
                  min={15}
                  max={300}
                  step={5}
                  value={volume}
                  onChange={(e) => setVolume(Number(e.target.value))}
                  className="mt-2 w-full cursor-pointer accent-[#0F766E]"
                />
              </label>
              <label className="block text-xs text-slate-600">
                <span className="flex justify-between">
                  <span>Mensualidad</span>
                  <strong className="text-[#182322]">${ticket.toLocaleString('es-MX')}</strong>
                </span>
                <input
                  type="range"
                  min={400}
                  max={5000}
                  step={100}
                  value={ticket}
                  onChange={(e) => setTicket(Number(e.target.value))}
                  className="mt-2 w-full cursor-pointer accent-[#0F766E]"
                />
              </label>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-[#DDD9CE] bg-[#F5F4F0] p-4 lg:col-span-5">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-semibold text-slate-600">Ahorro mensual</span>
              <span className="text-2xl font-extrabold text-[#0F766E]">
                ${monthlySavings.toLocaleString('es-MX')} MXN
              </span>
            </div>
            <div className="mt-1 flex items-baseline justify-between gap-2 text-xs">
              <span className="text-slate-600">Ahorro anual proyectado</span>
              <span className="inline-flex items-center gap-1 font-bold text-[#182322]">
                <ArrowRight className="h-3 w-3 text-[#0F766E]" />
                ${annualSavings.toLocaleString('es-MX')} MXN/año
              </span>
            </div>
            <div className="mt-3 space-y-1.5 text-[10px] text-slate-600">
              <div className="flex items-center gap-2">
                <span className="w-20">CoDi® pey</span>
                <div className="h-2 flex-1 rounded-full bg-teal-100">
                  <div className="h-2 w-2 rounded-full bg-[#0F766E]" />
                </div>
                <span className="font-bold text-[#0F766E]">$0.00</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-20">Tarjeta 4.06%</span>
                <div className="h-2 flex-1 rounded-full bg-rose-100">
                  <div className="h-2 w-full rounded-full bg-rose-500/80" />
                </div>
                <span className="font-bold text-rose-600">-${monthlySavings.toLocaleString('es-MX')}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
