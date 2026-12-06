import { useState } from 'react';
import { Loader2, UserPlus, X } from 'lucide-react';

interface AddMemberModalProps {
  orgName: string;
  defaultPlan: string;
  defaultFee: number;
  onAdd: (payload: {
    fullName: string;
    planLabel: string;
    phoneNumber: string;
    monthlyFeeMxn: number;
  }) => Promise<void>;
  onClose: () => void;
}

export function AddMemberModal({
  orgName,
  defaultPlan,
  defaultFee,
  onAdd,
  onClose,
}: AddMemberModalProps) {
  const [fullName, setFullName] = useState('');
  const [planLabel, setPlanLabel] = useState(defaultPlan);
  const [phoneNumber, setPhoneNumber] = useState('');
  const [monthlyFeeMxn, setMonthlyFeeMxn] = useState(String(defaultFee));
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onAdd({
        fullName,
        planLabel,
        phoneNumber,
        monthlyFeeMxn: Number(monthlyFeeMxn) || defaultFee,
      });
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
      <div className="relative w-full max-w-md rounded-3xl border border-[#E5E2DC] bg-white p-6 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar"
          className="absolute top-4 right-4 cursor-pointer rounded-full border border-[#E5E2DC] bg-[#F8F7F4] p-1.5 text-gray-600 hover:bg-gray-200"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-2 text-[#102A26]">
          <UserPlus className="h-5 w-5" />
          <h3 className="font-display text-xl font-bold">Agregar socio / residente</h3>
        </div>
        <p className="mt-1 text-xs text-gray-500">
          Registra un socio en <strong>{orgName}</strong> con un celular real para probar el cobro
          CoDi Push directo a su app bancaria.
        </p>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-3 text-xs">
          <div>
            <label className="font-semibold text-gray-700">Nombre completo</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Ej. Andrea López"
              className="mt-1 w-full rounded-xl border border-[#E5E2DC] bg-[#F8F7F4] px-3 py-2.5 text-gray-900 focus:border-[#102A26] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-semibold text-gray-700">Plan / Depto</label>
              <input
                type="text"
                required
                value={planLabel}
                onChange={(e) => setPlanLabel(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#E5E2DC] bg-[#F8F7F4] px-3 py-2.5 text-gray-900 focus:border-[#102A26] focus:outline-none"
              />
            </div>
            <div>
              <label className="font-semibold text-gray-700">Cuota (MXN)</label>
              <input
                type="number"
                min={1}
                required
                value={monthlyFeeMxn}
                onChange={(e) => setMonthlyFeeMxn(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#E5E2DC] bg-[#F8F7F4] px-3 py-2.5 font-mono text-gray-900 focus:border-[#102A26] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="font-semibold text-gray-700">Celular CoDi (10 dígitos)</label>
            <input
              type="tel"
              required
              maxLength={14}
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              placeholder="5512345678"
              className="mt-1 w-full rounded-xl border border-[#E5E2DC] bg-[#F8F7F4] px-3 py-2.5 font-mono text-gray-900 focus:border-[#102A26] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="mt-2 flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#102A26] py-3 font-bold text-white transition hover:bg-[#193d37] disabled:opacity-50"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Dar de alta como pendiente
          </button>
        </form>
      </div>
    </div>
  );
}
