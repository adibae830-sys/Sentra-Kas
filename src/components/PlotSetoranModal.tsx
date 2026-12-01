import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  Layers,
  ShieldCheck,
  Wallet,
  X,
} from 'lucide-react';
import {
  formatTanggalId,
  IURAN_WAJIB_PER_BULAN,
  rupiah,
} from '../lib/financeEngine';
import { FinanceDataset, KonfirmasiSetoran, Pinjaman } from '../types/finance';
import { CurrencyInput } from './CurrencyInput';

export interface PlotSetoranDecision {
  nominalSimpanan: number;
  nominalAngsuran: number;
  targetLoan: Pinjaman | null;
}

interface PlotSetoranModalProps {
  item: KonfirmasiSetoran | null;
  dataset: FinanceDataset | null;
  isSubmitting: boolean;
  onClose: () => void;
  onConfirmPlot: (item: KonfirmasiSetoran, decision: PlotSetoranDecision) => void;
}

type PlotMode = 'simpanan' | 'split' | 'pinjaman';

export const PlotSetoranModal: React.FC<PlotSetoranModalProps> = ({
  item,
  dataset,
  isSubmitting,
  onClose,
  onConfirmPlot,
}) => {
  const [mode, setMode] = useState<PlotMode>('simpanan');
  const [selectedLoanId, setSelectedLoanId] = useState<string>('');
  const [showOtherMemberLoans, setShowOtherMemberLoans] = useState(false);
  const [simpananDigits, setSimpananDigits] = useState<string>('0');
  const [angsuranDigits, setAngsuranDigits] = useState<string>('0');

  const memberMap = useMemo(() => {
    const map = new Map<string, string>();
    dataset?.anggota.forEach((a) => map.set(a.id, a.nama));
    return map;
  }, [dataset?.anggota]);

  const memberActiveLoans = useMemo(() => {
    if (!item || !dataset) return [];
    return dataset.pinjaman.filter(
      (p) => p.idAnggota === item.idAnggota && p.status === 'Berjalan' && p.sisa > 0
    );
  }, [dataset, item]);

  const allActiveLoans = useMemo(() => {
    if (!dataset) return [];
    return dataset.pinjaman.filter((p) => p.status === 'Berjalan' && p.sisa > 0);
  }, [dataset]);

  const displayedLoans = useMemo(
    () => (showOtherMemberLoans ? allActiveLoans : memberActiveLoans),
    [showOtherMemberLoans, allActiveLoans, memberActiveLoans]
  );

  // Initialize state whenever target item opens
  useEffect(() => {
    if (!item) return;

    const initialShowOther = false;
    setShowOtherMemberLoans(initialShowOther);

    const firstLoan =
      (item.idPinjaman
        ? allActiveLoans.find((p) => p.idPinjaman === item.idPinjaman)
        : undefined) ||
      memberActiveLoans[0] ||
      null;

    setSelectedLoanId(firstLoan?.idPinjaman || '');

    if (item.jenisSetoran === 'Angsuran' && firstLoan) {
      const ang = Math.min(item.jumlah, firstLoan.sisa);
      const simp = Math.max(item.jumlah - ang, 0);
      setMode(simp > 0 ? 'split' : 'pinjaman');
      setSimpananDigits(String(simp));
      setAngsuranDigits(String(ang));
      return;
    }

    if (item.jenisSetoran === 'Gabungan' && firstLoan) {
      const baseSimp =
        item.jumlahSimpanan > 0
          ? Math.min(item.jumlahSimpanan, item.jumlah)
          : Math.min(IURAN_WAJIB_PER_BULAN, item.jumlah);
      const ang = Math.min(Math.max(item.jumlah - baseSimp, 0), firstLoan.sisa);
      const simp = Math.max(item.jumlah - ang, 0);
      setMode('split');
      setSimpananDigits(String(simp));
      setAngsuranDigits(String(ang));
      return;
    }

    // Pengajuan Simpanan > Rp 100.000 & anggota punya pinjaman aktif -> siapkan split default
    if (
      item.jenisSetoran === 'Simpanan' &&
      item.jumlah > IURAN_WAJIB_PER_BULAN &&
      firstLoan
    ) {
      const excess = item.jumlah - IURAN_WAJIB_PER_BULAN;
      const ang = Math.min(excess, firstLoan.sisa);
      const simp = item.jumlah - ang;
      setMode('split');
      setSimpananDigits(String(simp));
      setAngsuranDigits(String(ang));
      return;
    }

    setMode('simpanan');
    setSimpananDigits(String(item.jumlah));
    setAngsuranDigits('0');
  }, [item, memberActiveLoans, allActiveLoans]);

  const selectedLoan = useMemo(
    () => allActiveLoans.find((p) => p.idPinjaman === selectedLoanId) || null,
    [allActiveLoans, selectedLoanId]
  );

  if (!item || !dataset) return null;

  const totalTransfer = item.jumlah;
  const namaPengirim = memberMap.get(item.idAnggota) || item.idAnggota;
  const nominalSimpanan = mode === 'simpanan' ? totalTransfer : Math.max(Number(simpananDigits) || 0, 0);
  const nominalAngsuran = mode === 'simpanan' ? 0 : Math.max(Number(angsuranDigits) || 0, 0);

  const applySplitWithAngsuran = (desiredAngsuran: number, loanOverride?: Pinjaman | null) => {
    const activeTarget = loanOverride !== undefined ? loanOverride : selectedLoan;
    const maxAllowed = activeTarget ? Math.min(totalTransfer, activeTarget.sisa) : totalTransfer;
    const clampedAng = Math.max(0, Math.min(Math.round(desiredAngsuran), maxAllowed));
    const remSimp = Math.max(totalTransfer - clampedAng, 0);
    setAngsuranDigits(String(clampedAng));
    setSimpananDigits(String(remSimp));
  };

  const handleSelectMode = (nextMode: PlotMode) => {
    setMode(nextMode);
    if (nextMode === 'simpanan') {
      setSimpananDigits(String(totalTransfer));
      setAngsuranDigits('0');
      return;
    }

    const loanToUse =
      selectedLoan || displayedLoans[0] || allActiveLoans[0] || null;
    if (loanToUse && loanToUse.idPinjaman !== selectedLoanId) {
      setSelectedLoanId(loanToUse.idPinjaman);
    }
    if (!loanToUse && allActiveLoans.length > 0) {
      setShowOtherMemberLoans(true);
    }

    if (nextMode === 'split') {
      const targetAfterIuran = Math.max(totalTransfer - IURAN_WAJIB_PER_BULAN, 0);
      const fallback = targetAfterIuran > 0 ? targetAfterIuran : totalTransfer;
      applySplitWithAngsuran(fallback, loanToUse);
    } else {
      applySplitWithAngsuran(totalTransfer, loanToUse);
    }
  };

  const handleSelectLoan = (loan: Pinjaman) => {
    setSelectedLoanId(loan.idPinjaman);
    if (mode === 'pinjaman') {
      applySplitWithAngsuran(totalTransfer, loan);
    } else if (mode === 'split') {
      const desired =
        nominalAngsuran > 0
          ? nominalAngsuran
          : totalTransfer > IURAN_WAJIB_PER_BULAN
            ? totalTransfer - IURAN_WAJIB_PER_BULAN
            : totalTransfer;
      applySplitWithAngsuran(desired, loan);
    }
  };

  const validationError = (() => {
    if (nominalSimpanan + nominalAngsuran !== totalTransfer) {
      return `Total plot Simpanan + Pinjaman harus sama dengan ${rupiah(totalTransfer)}.`;
    }
    if (mode !== 'simpanan') {
      if (!selectedLoan) {
        return 'Pilih pinjaman tujuan pelunasan terlebih dahulu.';
      }
      if (nominalAngsuran <= 0) {
        return 'Nominal pelunasan / angsuran pinjaman harus lebih dari Rp 0, atau pilih mode Simpanan Saja.';
      }
      if (nominalAngsuran > selectedLoan.sisa) {
        return `Nominal angsuran (${rupiah(nominalAngsuran)}) melebihi sisa pinjaman ${selectedLoan.idPinjaman} (${rupiah(selectedLoan.sisa)}).`;
      }
    }
    return null;
  })();

  const sisaSetelahAcc = selectedLoan
    ? Math.max(selectedLoan.sisa - nominalAngsuran, 0)
    : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="plot-setoran-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] shadow-2xl sm:rounded-2xl sm:pb-0">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between bg-gradient-to-r from-[#103D1B] via-[#1B5727] to-[#287336] px-5 py-4 text-white">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15">
              <ShieldCheck className="h-5 w-5 text-amber-300" />
            </span>
            <div>
              <h3 id="plot-setoran-title" className="text-sm font-bold sm:text-base">
                ACC &amp; Atur Plot Keuangan Setoran
              </h3>
              <p className="text-[11px] text-emerald-100">
                {namaPengirim} ({item.idAnggota}) · {item.metodeBayar}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="rounded-lg p-1.5 text-emerald-100 hover:bg-white/15 hover:text-white disabled:opacity-50"
            aria-label="Tutup"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {/* Summary Transfer Banner */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-[#F4FAF5] p-4">
            <div>
              <p className="text-[11px] font-bold tracking-wider text-[#1E5B2A] uppercase">
                Total Dana Masuk dari Anggota
              </p>
              <p className="mt-0.5 font-mono text-2xl font-bold tabular-nums text-[#103D1B]">
                {rupiah(totalTransfer)}
              </p>
              <p className="mt-0.5 text-xs text-slate-600">
                Pengajuan awal: <strong>{item.jenisSetoran}</strong>
                {item.keterangan ? ` · "${item.keterangan}"` : ''}
              </p>
            </div>
            {totalTransfer > IURAN_WAJIB_PER_BULAN && (
              <span className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-900">
                Kelebihan dari Iuran 100rb: {rupiah(totalTransfer - IURAN_WAJIB_PER_BULAN)}
              </span>
            )}
          </div>

          {/* 3 Mode Plot Buttons */}
          <div>
            <p className="mb-2 text-xs font-semibold text-slate-700">
              Pilih Plot / Alokasi Keuangan
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <button
                type="button"
                onClick={() => handleSelectMode('simpanan')}
                className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition-all ${
                  mode === 'simpanan'
                    ? 'border-[#1E5B2A] bg-[#EAF4EC] text-[#103D1B] shadow-2xs'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Wallet className="h-4 w-4 shrink-0 text-[#1E5B2A]" />
                <div>
                  <p>Simpanan Saja</p>
                  <p className="text-[10px] font-normal text-slate-500">100% ke Iuran</p>
                </div>
              </button>

              <button
                type="button"
                disabled={allActiveLoans.length === 0}
                onClick={() => handleSelectMode('split')}
                className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-45 ${
                  mode === 'split'
                    ? 'border-[#1E5B2A] bg-[#EAF4EC] text-[#103D1B] shadow-2xs'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Layers className="h-4 w-4 shrink-0 text-[#1E5B2A]" />
                <div>
                  <p>Iuran + Pinjaman</p>
                  <p className="text-[10px] font-normal text-slate-500">
                    Bagi simpanan &amp; lunas
                  </p>
                </div>
              </button>

              <button
                type="button"
                disabled={allActiveLoans.length === 0}
                onClick={() => handleSelectMode('pinjaman')}
                className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-45 ${
                  mode === 'pinjaman'
                    ? 'border-[#1E5B2A] bg-[#EAF4EC] text-[#103D1B] shadow-2xs'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <CreditCard className="h-4 w-4 shrink-0 text-[#1E5B2A]" />
                <div>
                  <p>Pinjaman Saja</p>
                  <p className="text-[10px] font-normal text-slate-500">
                    Fokus pelunasan
                  </p>
                </div>
              </button>
            </div>
          </div>

          {/* Loan Selector & Split Controls */}
          {mode !== 'simpanan' && (
            <div className="space-y-4 rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-slate-800">
                  Pilih Pinjaman yang Akan Dibayar / Dilunasi
                </p>
                {allActiveLoans.length > memberActiveLoans.length && (
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-slate-600">
                    <input
                      type="checkbox"
                      checked={showOtherMemberLoans}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setShowOtherMemberLoans(checked);
                        const pool = checked ? allActiveLoans : memberActiveLoans;
                        if (pool.length > 0 && !pool.some((l) => l.idPinjaman === selectedLoanId)) {
                          handleSelectLoan(pool[0]);
                        }
                      }}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-[#1E5B2A]"
                    />
                    Tampilkan pinjaman anggota lain
                  </label>
                )}
              </div>

              {displayedLoans.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-white p-3.5 text-center text-xs text-slate-500">
                  {namaPengirim} tidak memiliki pinjaman berstatus <strong>Berjalan</strong>.
                  {allActiveLoans.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowOtherMemberLoans(true);
                        handleSelectLoan(allActiveLoans[0]);
                      }}
                      className="mt-1.5 block w-full font-semibold text-[#1E5B2A] hover:underline"
                    >
                      Pilih dari pinjaman aktif anggota lain →
                    </button>
                  )}
                </div>
              ) : (
                <div className="max-h-48 space-y-2 overflow-y-auto pr-1">
                  {displayedLoans.map((loan) => {
                    const isSelected = loan.idPinjaman === selectedLoanId;
                    const loanOwner = memberMap.get(loan.idAnggota) || loan.idAnggota;
                    return (
                      <button
                        key={loan.idPinjaman}
                        type="button"
                        onClick={() => handleSelectLoan(loan)}
                        className={`flex w-full items-center justify-between gap-3 rounded-xl border p-3 text-left transition-all ${
                          isSelected
                            ? 'border-[#1E5B2A] bg-white ring-2 ring-[#1E5B2A]/20'
                            : 'border-slate-200 bg-white/80 hover:border-slate-300'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono text-xs font-bold text-slate-900">
                              {loan.idPinjaman}
                            </span>
                            {showOtherMemberLoans && (
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                                {loanOwner}
                              </span>
                            )}
                            {isSelected && nominalAngsuran === loan.sisa && (
                              <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-[#103D1B]">
                                LUNAS
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            {formatTanggalId(loan.tanggal)} · Pokok {rupiah(loan.jumlah)} · Cicilan{' '}
                            {rupiah(loan.angsuranPerBulan)}/bln
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="text-[10px] text-slate-500">Sisa Pinjaman</p>
                          <p className="font-mono text-sm font-bold text-amber-700">
                            {rupiah(loan.sisa)}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Split Amount Inputs */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                    Plot ke Simpanan / Iuran (Rp)
                  </label>
                  <CurrencyInput
                    value={simpananDigits}
                    onValueChange={(digits) => {
                      const val = Math.min(Math.max(Number(digits) || 0, 0), totalTransfer);
                      setSimpananDigits(String(val));
                      setAngsuranDigits(String(totalTransfer - val));
                    }}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                    Plot ke Pelunasan / Angsuran (Rp)
                  </label>
                  <CurrencyInput
                    value={angsuranDigits}
                    onValueChange={(digits) => {
                      const val = Math.min(Math.max(Number(digits) || 0, 0), totalTransfer);
                      setAngsuranDigits(String(val));
                      setSimpananDigits(String(totalTransfer - val));
                    }}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900"
                  />
                </div>
              </div>

              {/* Quick Allocation Chips */}
              {selectedLoan && (
                <div className="flex flex-wrap gap-1.5">
                  {totalTransfer > IURAN_WAJIB_PER_BULAN && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode('split');
                        applySplitWithAngsuran(totalTransfer - IURAN_WAJIB_PER_BULAN);
                      }}
                      className="rounded-lg border border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1E5B2A] hover:bg-[#EAF4EC]"
                    >
                      Iuran 100rb + Sisa ke Pinjaman (
                      {rupiah(Math.min(totalTransfer - IURAN_WAJIB_PER_BULAN, selectedLoan.sisa))})
                    </button>
                  )}
                  {selectedLoan.angsuranPerBulan > 0 &&
                    selectedLoan.angsuranPerBulan <= totalTransfer && (
                      <button
                        type="button"
                        onClick={() => {
                          setMode(selectedLoan.angsuranPerBulan < totalTransfer ? 'split' : 'pinjaman');
                          applySplitWithAngsuran(selectedLoan.angsuranPerBulan);
                        }}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        1x Cicilan ({rupiah(selectedLoan.angsuranPerBulan)})
                      </button>
                    )}
                  {selectedLoan.sisa <= totalTransfer && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode(selectedLoan.sisa < totalTransfer ? 'split' : 'pinjaman');
                        applySplitWithAngsuran(selectedLoan.sisa);
                      }}
                      className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-100"
                    >
                      Lunasi Sisa ({rupiah(selectedLoan.sisa)})
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Validation Warning */}
          {validationError && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <div className="space-y-1.5">
                <p className="font-medium">{validationError}</p>
                {selectedLoan && nominalAngsuran > selectedLoan.sisa && (
                  <button
                    type="button"
                    onClick={() => applySplitWithAngsuran(selectedLoan.sisa)}
                    className="rounded-lg bg-red-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-red-800"
                  >
                    Sesuaikan Angsuran ke {rupiah(selectedLoan.sisa)} (Lunas)
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Live Ledger Preview */}
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 text-xs">
            <p className="mb-2 font-bold text-slate-800">Rincian Pencatatan Saat ACC:</p>
            <ul className="space-y-1.5 text-slate-700">
              {nominalSimpanan > 0 && (
                <li className="flex items-center justify-between gap-2">
                  <span>KasMasuk · Simpanan ({namaPengirim})</span>
                  <span className="font-mono font-bold text-[#1E5B2A]">
                    {rupiah(nominalSimpanan)}
                  </span>
                </li>
              )}
              {mode !== 'simpanan' && nominalAngsuran > 0 && selectedLoan && (
                <>
                  <li className="flex items-center justify-between gap-2">
                    <span>
                      KasMasuk &amp; Angsuran · {selectedLoan.idPinjaman} (
                      {memberMap.get(selectedLoan.idAnggota) || selectedLoan.idAnggota})
                    </span>
                    <span className="font-mono font-bold text-[#1E5B2A]">
                      {rupiah(nominalAngsuran)}
                    </span>
                  </li>
                  <li className="flex items-center justify-between gap-2 border-t border-slate-100 pt-1.5 text-[11px] text-slate-500">
                    <span>Sisa Pinjaman {selectedLoan.idPinjaman} Setelah ACC</span>
                    <span className="font-mono font-bold text-slate-900">
                      {rupiah(sisaSetelahAcc)} ({sisaSetelahAcc <= 0 ? 'LUNAS' : 'Berjalan'})
                    </span>
                  </li>
                </>
              )}
            </ul>
          </div>
        </div>

        {/* Footer */}
        <div className="flex shrink-0 items-center justify-end gap-2.5 border-t border-slate-200 bg-slate-50 px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={isSubmitting || Boolean(validationError)}
            onClick={() =>
              onConfirmPlot(item, {
                nominalSimpanan,
                nominalAngsuran: mode === 'simpanan' ? 0 : nominalAngsuran,
                targetLoan: mode === 'simpanan' ? null : selectedLoan,
              })
            }
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E5B2A] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#154620] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <CheckCircle2 className="h-4 w-4" />
            {isSubmitting ? 'Memproses ACC...' : 'ACC & Catat Plot'}
          </button>
        </div>
      </div>
    </div>
  );
};
