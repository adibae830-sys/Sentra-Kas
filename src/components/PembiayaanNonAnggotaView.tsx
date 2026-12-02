import React, { useMemo, useState } from 'react';
import {
  Check,
  ClipboardCheck,
  Copy,
  CreditCard,
  Lock,
  MessageCircle,
  Pencil,
  Search,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { formatNoWA, formatTanggalId, rupiah } from '../lib/financeEngine';
import {
  FinanceDataset,
  KonfirmasiNonAnggota,
  PembiayaanNonAnggota,
} from '../types/finance';
import { CurrencyInput } from './CurrencyInput';

interface PembiayaanNonAnggotaViewProps {
  dataset: FinanceDataset;
  onCreatePembiayaan: (payload: {
    namaPemohon: string;
    nohp: string;
    namaBarang: string;
    hargaBarang: number;
    marginPersen: number;
    tenor: number;
    langsungAcc: boolean;
    catatKasKeluar: boolean;
  }) => void;
  onAccPembiayaan: (item: PembiayaanNonAnggota, catatKasKeluar: boolean) => void;
  onUpdatePembiayaan: (updated: PembiayaanNonAnggota) => void;
  onTolakPembiayaan: (item: PembiayaanNonAnggota) => void;
  onBayarAngsuran: (payload: {
    pembiayaan: PembiayaanNonAnggota;
    jumlah: number;
    catatKasMasuk: boolean;
  }) => void;
  onAccKonfirmasiCicilan: (item: KonfirmasiNonAnggota, catatKasMasuk: boolean) => void;
  onTolakKonfirmasiCicilan: (item: KonfirmasiNonAnggota) => void;
  onDeletePembiayaan: (item: PembiayaanNonAnggota) => void;
}

export const PembiayaanNonAnggotaView: React.FC<PembiayaanNonAnggotaViewProps> = ({
  dataset,
  onCreatePembiayaan,
  onAccPembiayaan,
  onUpdatePembiayaan,
  onTolakPembiayaan,
  onBayarAngsuran,
  onAccKonfirmasiCicilan,
  onTolakKonfirmasiCicilan,
  onDeletePembiayaan,
}) => {
  const [namaPemohon, setNamaPemohon] = useState('');
  const [nohp, setNohp] = useState('');
  const [namaBarang, setNamaBarang] = useState('');
  const [hargaBarang, setHargaBarang] = useState('');
  const [marginPersen, setMarginPersen] = useState('20');
  const [tenor, setTenor] = useState('6');
  const [catatKasKeluarForm, setCatatKasKeluarForm] = useState(true);

  const [statusFilter, setStatusFilter] = useState<
    'Semua' | 'Menunggu' | 'Berjalan' | 'Lunas' | 'Ditolak'
  >('Semua');
  const [search, setSearch] = useState('');

  // Quick pay installment modal state
  const [payTarget, setPayTarget] = useState<PembiayaanNonAnggota | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payCatatKasMasuk, setPayCatatKasMasuk] = useState(true);
  const [editTarget, setEditTarget] = useState<PembiayaanNonAnggota | null>(null);
  const [editNama, setEditNama] = useState('');
  const [editNohp, setEditNohp] = useState('');
  const [editBarang, setEditBarang] = useState('');
  const [editHarga, setEditHarga] = useState('');
  const [editMargin, setEditMargin] = useState('20');
  const [editTenor, setEditTenor] = useState('6');
  const [accKonfirmasiCatatKas, setAccKonfirmasiCatatKas] = useState(true);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCekLink, setCopiedCekLink] = useState(false);

  const originUrl = typeof window !== 'undefined' ? window.location.origin : '';
  const shareApplyUrl = originUrl ? `${originUrl}/?pengajuan=non-anggota` : '/?pengajuan=non-anggota';
  const shareCekUrl = originUrl ? `${originUrl}/?cek-cicilan=non-anggota` : '/?cek-cicilan=non-anggota';

  const handleCopyApplyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareApplyUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleCopyCekLink = async () => {
    try {
      await navigator.clipboard.writeText(shareCekUrl);
      setCopiedCekLink(true);
      setTimeout(() => setCopiedCekLink(false), 2500);
    } catch {
      // Ignore clipboard failure
    }
  };

  const numericHarga = Number(hargaBarang) || 0;
  const numericMarginPct = Math.max(Number(marginPersen) || 0, 0);
  const numericTenor = Math.max(Math.round(Number(tenor) || 0), 1);
  const nominalMargin = Math.round((numericHarga * numericMarginPct) / 100);
  const totalPembiayaan = numericHarga + nominalMargin;
  const estimasiCicilan = numericTenor > 0 ? Math.round(totalPembiayaan / numericTenor) : 0;

  const list = useMemo(
    () => (dataset.pembiayaanNonAnggota || []).slice().reverse(),
    [dataset.pembiayaanNonAnggota]
  );

  const riwayatAngsuran = useMemo(
    () => (dataset.angsuranNonAnggota || []).slice().reverse(),
    [dataset.angsuranNonAnggota]
  );

  const pendingKonfirmasiCicilan = useMemo(
    () =>
      (dataset.konfirmasiNonAnggota || [])
        .filter((k) => k.status === 'Menunggu')
        .slice()
        .reverse(),
    [dataset.konfirmasiNonAnggota]
  );

  const metrics = useMemo(() => {
    const aktifDanLunas = list.filter(
      (p) => p.status === 'Berjalan' || p.status === 'Lunas'
    );
    const totalModal = aktifDanLunas.reduce((sum, p) => sum + p.hargaBarang, 0);
    const totalMargin = aktifDanLunas.reduce(
      (sum, p) => sum + Math.max(p.totalPembiayaan - p.hargaBarang, 0),
      0
    );
    const totalPiutang = list
      .filter((p) => p.status === 'Berjalan')
      .reduce((sum, p) => sum + p.sisa, 0);
    const menungguCount = list.filter((p) => p.status === 'Menunggu').length;
    return { totalModal, totalMargin, totalPiutang, menungguCount };
  }, [list]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return list.filter((item) => {
      if (statusFilter !== 'Semua' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.namaPemohon.toLowerCase().includes(q) ||
        item.namaBarang.toLowerCase().includes(q) ||
        item.idPembiayaan.toLowerCase().includes(q) ||
        item.nohp.toLowerCase().includes(q)
      );
    });
  }, [list, statusFilter, search]);

  const handleSubmit = (langsungAcc: boolean) => {
    if (!namaPemohon.trim() || !namaBarang.trim()) return;
    if (numericHarga <= 0 || numericTenor <= 0) return;
    onCreatePembiayaan({
      namaPemohon: namaPemohon.trim(),
      nohp: nohp.trim(),
      namaBarang: namaBarang.trim(),
      hargaBarang: numericHarga,
      marginPersen: numericMarginPct,
      tenor: numericTenor,
      langsungAcc,
      catatKasKeluar: catatKasKeluarForm,
    });
    setNamaPemohon('');
    setNohp('');
    setNamaBarang('');
    setHargaBarang('');
  };

  const openPayModal = (item: PembiayaanNonAnggota) => {
    const cicilan = Math.round(item.totalPembiayaan / Math.max(item.tenor, 1));
    setPayTarget(item);
    setPayAmount(String(Math.min(cicilan || item.sisa, item.sisa)));
    setPayCatatKasMasuk(true);
  };

  const openEditModal = (item: PembiayaanNonAnggota) => {
    setEditTarget(item);
    setEditNama(item.namaPemohon);
    setEditNohp(item.nohp);
    setEditBarang(item.namaBarang);
    setEditHarga(String(item.hargaBarang));
    setEditMargin(String(item.marginPersen));
    setEditTenor(String(item.tenor));
  };

  const editNumericHarga = Number(editHarga) || 0;
  const editNumericMargin = Math.max(Number(editMargin) || 0, 0);
  const editNumericTenor = Math.max(Math.round(Number(editTenor) || 0), 1);
  const editNominalMargin = Math.round((editNumericHarga * editNumericMargin) / 100);
  const editTotalPembiayaan = editNumericHarga + editNominalMargin;
  const editEstimasiCicilan =
    editNumericTenor > 0 ? Math.round(editTotalPembiayaan / editNumericTenor) : 0;

  const buildWaRincianUrl = (item: PembiayaanNonAnggota) => {
    const waNum = formatNoWA(item.nohp);
    const cicilan = Math.round(item.totalPembiayaan / Math.max(item.tenor, 1));
    const cekPersonalUrl = originUrl
      ? `${originUrl}/?cek-cicilan=non-anggota&id=${encodeURIComponent(item.idPembiayaan)}`
      : '';
    const lines = [
      `*RINCIAN PEMBIAYAAN BARANG — KSP SENTRA*`,
      `No. Kontrak: *${item.idPembiayaan}*`,
      `Pemohon: *${item.namaPemohon}*`,
      `Barang: *${item.namaBarang}*`,
      `--------------------------------`,
      `• Total Pembiayaan (${item.tenor} bln): *${rupiah(item.totalPembiayaan)}*`,
      `• Cicilan / Bulan: *${rupiah(cicilan)}*`,
      `• Sudah Dibayar: ${rupiah(item.totalDibayar)}`,
      `• Sisa Tagihan: *${rupiah(item.sisa)}*`,
      `• Status: *${item.status}*`,
      ...(cekPersonalUrl
        ? [
            `--------------------------------`,
            `Cek tagihan & setor cicilan online:`,
            cekPersonalUrl,
          ]
        : []),
    ].join('\n');
    const encoded = encodeURIComponent(lines);
    return waNum ? `https://wa.me/${waNum}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
  };

  return (
    <div className="space-y-6">
      {/* Admin-only Notice + Shareable Public Form Links */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-[#F4FAF5] px-4 py-3 text-xs text-[#103D1B]">
        <div className="flex items-center gap-2.5">
          <Lock className="h-4 w-4 shrink-0 text-[#1E5B2A]" />
          <span>
            <strong>Akses Khusus Administrator:</strong> Fitur pembiayaan pembelian barang bagi non-anggota dengan margin keuntungan (default <strong>20%</strong>) ini tersembunyi dari Bendahara &amp; Anggota.
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyApplyLink}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#1E5B2A] shadow-2xs transition-colors hover:bg-[#EAF4EC]"
          >
            {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copiedLink ? 'Link Pengajuan Disalin!' : 'Salin Link Form Pengajuan'}
          </button>
          <button
            type="button"
            onClick={handleCopyCekLink}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 shadow-2xs transition-colors hover:bg-amber-100"
          >
            {copiedCekLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copiedCekLink ? 'Link Cek Cicilan Disalin!' : 'Salin Link Cek & Bayar'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5">
          <p className="text-xs font-semibold text-slate-500">Total Modal Barang</p>
          <p className="mt-2 font-mono text-xl font-bold tabular-nums text-slate-900 sm:text-2xl">
            {rupiah(metrics.totalModal)}
          </p>
          <p className="mt-2 border-t border-slate-100 pt-2 text-[11px] text-slate-500">
            Pokok pembelian barang aktif &amp; lunas
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-[#F4FAF5] p-4 shadow-xs sm:p-5">
          <p className="text-xs font-semibold text-[#1E5B2A]">Total Margin Keuntungan</p>
          <p className="mt-2 font-mono text-xl font-bold tabular-nums text-[#103D1B] sm:text-2xl">
            {rupiah(metrics.totalMargin)}
          </p>
          <p className="mt-2 border-t border-emerald-200/70 pt-2 text-[11px] text-[#1E5B2A]">
            Akumulasi margin pembiayaan barang
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5">
          <p className="text-xs font-semibold text-slate-500">Piutang Non-Anggota</p>
          <p className="mt-2 font-mono text-xl font-bold tabular-nums text-amber-600 sm:text-2xl">
            {rupiah(metrics.totalPiutang)}
          </p>
          <p className="mt-2 border-t border-slate-100 pt-2 text-[11px] text-slate-500">
            Sisa tagihan cicilan berjalan
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5">
          <p className="text-xs font-semibold text-slate-500">Menunggu ACC</p>
          <p
            className={`mt-2 font-mono text-xl font-bold tabular-nums sm:text-2xl ${
              metrics.menungguCount + pendingKonfirmasiCicilan.length > 0
                ? 'text-amber-600'
                : 'text-slate-900'
            }`}
          >
            {metrics.menungguCount + pendingKonfirmasiCicilan.length}
          </p>
          <p className="mt-2 border-t border-slate-100 pt-2 text-[11px] text-slate-500">
            {metrics.menungguCount} pengajuan · {pendingKonfirmasiCicilan.length} setor cicilan
          </p>
        </div>
      </div>

      {/* Antrean Konfirmasi Cicilan Non-Anggota */}
      {pendingKonfirmasiCicilan.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
                <ClipboardCheck className="h-4 w-4" />
              </span>
              <div>
                <h3 className="text-sm font-bold text-amber-950">
                  Konfirmasi Setor Cicilan Non-Anggota ({pendingKonfirmasiCicilan.length} Menunggu ACC)
                </h3>
                <p className="text-xs text-amber-900/80">
                  Cek mutasi SeaBank / QRIS Anda sebelum menekan ACC agar otomatis mengurangi sisa tagihan.
                </p>
              </div>
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-amber-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={accKonfirmasiCatatKas}
                onChange={(e) => setAccKonfirmasiCatatKas(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#1E5B2A]"
              />
              Catat ke KasMasuk saat ACC
            </label>
          </div>

          <div className="mt-4 space-y-2.5">
            {pendingKonfirmasiCicilan.map((k) => {
              const linked = list.find((p) => p.idPembiayaan === k.idPembiayaan);
              return (
                <div
                  key={k.idKonfirmasi}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200/80 bg-white p-3.5 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-slate-900">{k.namaPemohon}</span>
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-600">
                        {k.idPembiayaan}
                      </span>
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                        {k.metodeBayar}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-600">
                      {linked ? `Barang: ${linked.namaBarang} · Sisa: ${rupiah(linked.sisa)}` : k.nohp}
                      {k.keterangan ? ` · Catatan: ${k.keterangan}` : ''}
                    </p>
                    <p className="mt-0.5 text-[10px] text-slate-400">
                      {formatTanggalId(k.tanggal)} · {k.idKonfirmasi}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="mr-1 font-mono text-sm font-bold tabular-nums text-[#1E5B2A]">
                      {rupiah(k.jumlah)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onAccKonfirmasiCicilan(k, accKonfirmasiCatatKas)}
                      className="inline-flex items-center gap-1 rounded-xl bg-[#1E5B2A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#154620]"
                    >
                      <Check className="h-3.5 w-3.5" />
                      ACC Cicilan
                    </button>
                    <button
                      type="button"
                      onClick={() => onTolakKonfirmasiCicilan(k)}
                      className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                    >
                      <X className="h-3.5 w-3.5" />
                      Tolak
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Form + List Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6 lg:col-span-5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF4EC] text-[#1E5B2A]">
              <ShoppingBag className="h-4 w-4" />
            </span>
            <div>
              <h3 className="font-editorial text-lg font-bold text-slate-900">
                Catat Pembiayaan Barang
              </h3>
              <p className="text-xs text-slate-500">
                Untuk pemohon di luar anggota dengan perhitungan margin otomatis.
              </p>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSubmit(true);
            }}
            className="mt-5 space-y-3.5"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Nama Pemohon (Non-Anggota)
                </label>
                <input
                  type="text"
                  required
                  value={namaPemohon}
                  onChange={(e) => setNamaPemohon(e.target.value)}
                  placeholder="Contoh: Pak Budi Santoso"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  No. HP / WhatsApp
                </label>
                <input
                  type="tel"
                  value={nohp}
                  onChange={(e) => setNohp(e.target.value)}
                  placeholder="0812xxxxxxxx"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Nama Barang yang Dibiayai
              </label>
              <input
                type="text"
                required
                value={namaBarang}
                onChange={(e) => setNamaBarang(e.target.value)}
                placeholder="Contoh: Kulkas Sharp 2 Pintu / Laptop / HP"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Harga Beli / Modal Barang (Rp)
                </label>
                <CurrencyInput
                  required
                  value={hargaBarang}
                  onValueChange={(digits) => setHargaBarang(digits)}
                  placeholder="2.000.000"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Margin (%)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  required
                  value={marginPersen}
                  onChange={(e) => setMarginPersen(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Tenor Angsuran (Bulan)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  required
                  value={tenor}
                  onChange={(e) => setTenor(e.target.value)}
                  className="w-24 rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900"
                />
                <div className="flex flex-wrap gap-1.5">
                  {[3, 6, 10, 12].map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTenor(String(t))}
                      className={`rounded-lg border px-2.5 py-1.5 font-mono text-xs font-semibold ${
                        Number(tenor) === t
                          ? 'border-[#1E5B2A] bg-[#EAF4EC] text-[#1E5B2A]'
                          : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {t} bln
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {numericHarga > 0 && (
              <div className="space-y-1.5 rounded-2xl border border-emerald-200 bg-[#F4FAF5] p-3.5 text-xs">
                <div className="flex items-center justify-between text-slate-600">
                  <span>Harga Beli / Modal</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {rupiah(numericHarga)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[#1E5B2A]">
                  <span>Margin Keuntungan ({numericMarginPct}%)</span>
                  <span className="font-mono font-bold">+ {rupiah(nominalMargin)}</span>
                </div>
                <div className="flex items-center justify-between border-t border-emerald-200/80 pt-1.5 text-sm font-bold text-[#103D1B]">
                  <span>Total Harga Pembiayaan</span>
                  <span className="font-mono">{rupiah(totalPembiayaan)}</span>
                </div>
                <div className="flex items-center justify-between text-slate-600">
                  <span>Cicilan / Bulan ({numericTenor}x)</span>
                  <span className="font-mono font-bold text-[#1E5B2A]">
                    {rupiah(estimasiCicilan)} / bln
                  </span>
                </div>
              </div>
            )}

            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={catatKasKeluarForm}
                onChange={(e) => setCatatKasKeluarForm(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#1E5B2A]"
              />
              <span>
                Otomatis catat modal pembelian barang (<strong>{rupiah(numericHarga)}</strong>) ke{' '}
                <strong>KasKeluar</strong> saat disetujui/dicairkan.
              </span>
            </label>

            <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2">
              <button
                type="submit"
                disabled={!namaPemohon.trim() || !namaBarang.trim() || numericHarga <= 0}
                className="rounded-xl bg-[#1E5B2A] px-3.5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#154620] disabled:opacity-50"
              >
                ACC &amp; Cairkan Sekarang
              </button>
              <button
                type="button"
                disabled={!namaPemohon.trim() || !namaBarang.trim() || numericHarga <= 0}
                onClick={() => handleSubmit(false)}
                className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
              >
                Simpan Pengajuan (Menunggu)
              </button>
            </div>
          </form>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6 lg:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-editorial text-lg font-bold text-slate-900">
                Daftar Pembiayaan Non-Anggota
              </h3>
              <p className="text-xs text-slate-500">
                Kelola persetujuan, cicilan masuk, dan pelunasan barang pihak luar.
              </p>
            </div>

            <div className="relative w-full sm:w-56">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari pemohon / barang..."
                className="w-full rounded-xl border border-slate-300 bg-white py-2 pr-3 pl-9 text-xs text-slate-900"
              />
            </div>
          </div>

          <div className="mb-4 flex flex-wrap gap-1.5">
            {(['Semua', 'Menunggu', 'Berjalan', 'Lunas', 'Ditolak'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                  statusFilter === tab
                    ? 'bg-[#1E5B2A] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="space-y-3">
            {filtered.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-sm text-slate-400">
                Belum ada data pembiayaan non-anggota pada filter ini.
              </div>
            ) : (
              filtered.map((item) => {
                const marginNominal = Math.max(item.totalPembiayaan - item.hargaBarang, 0);
                const cicilanBulan = Math.round(item.totalPembiayaan / Math.max(item.tenor, 1));
                return (
                  <div
                    key={item.idPembiayaan}
                    className="rounded-2xl border border-slate-200/90 bg-[#F8FAF8] p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-slate-900">{item.namaPemohon}</span>
                          <span className="rounded-md bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200">
                            {item.idPembiayaan}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              item.status === 'Berjalan'
                                ? 'bg-emerald-100 text-[#103D1B]'
                                : item.status === 'Lunas'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : item.status === 'Ditolak'
                                    ? 'bg-red-50 text-red-700'
                                    : 'bg-amber-100 text-amber-900'
                            }`}
                          >
                            {item.status}
                          </span>
                        </div>
                        <p className="mt-1 text-xs font-semibold text-[#1E5B2A]">
                          Barang: {item.namaBarang}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          {formatTanggalId(item.tanggal)}
                          {item.nohp ? ` · WA: ${item.nohp}` : ''} · Tenor {item.tenor} bln (
                          {rupiah(cicilanBulan)}/bln)
                        </p>
                      </div>

                      <div className="text-right">
                        <p className="text-[11px] text-slate-500">Sisa Tagihan</p>
                        <p className="font-mono text-base font-bold tabular-nums text-amber-700">
                          {rupiah(item.sisa)}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl border border-slate-200/80 bg-white p-2.5 text-center text-[11px]">
                      <div>
                        <p className="text-slate-500">Modal Beli</p>
                        <p className="font-mono font-bold text-slate-900">
                          {rupiah(item.hargaBarang)}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500">Margin ({item.marginPersen}%)</p>
                        <p className="font-mono font-bold text-[#1E5B2A]">
                          + {rupiah(marginNominal)}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500">Total Jual</p>
                        <p className="font-mono font-bold text-slate-900">
                          {rupiah(item.totalPembiayaan)}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-2.5">
                      <div className="flex flex-wrap gap-2">
                        {item.status === 'Menunggu' && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditModal(item)}
                              className="inline-flex items-center gap-1 rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              Edit Pengajuan
                            </button>
                            <button
                              type="button"
                              onClick={() => onAccPembiayaan(item, catatKasKeluarForm)}
                              className="inline-flex items-center gap-1 rounded-xl bg-[#1E5B2A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#154620]"
                            >
                              <Check className="h-3.5 w-3.5" />
                              ACC &amp; Cairkan
                            </button>
                            <button
                              type="button"
                              onClick={() => onTolakPembiayaan(item)}
                              className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                            >
                              <X className="h-3.5 w-3.5" />
                              Tolak
                            </button>
                          </>
                        )}

                        {item.status === 'Berjalan' && (
                          <button
                            type="button"
                            onClick={() => openPayModal(item)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E5B2A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#154620]"
                          >
                            <CreditCard className="h-3.5 w-3.5" />
                            Bayar Cicilan
                          </button>
                        )}

                        <a
                          href={buildWaRincianUrl(item)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#1E5B2A] hover:bg-[#EAF4EC]"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          Kirim Rincian WA
                        </a>
                      </div>

                      <button
                        type="button"
                        onClick={() => onDeletePembiayaan(item)}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                        title="Hapus data pembiayaan"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Riwayat Angsuran Non-Anggota */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6">
        <h3 className="font-editorial text-lg font-bold text-slate-900">
          Riwayat Pembayaran Cicilan Non-Anggota
        </h3>
        <p className="mt-0.5 text-xs text-slate-500">
          Catatan angsuran yang diterima dari pemohon non-anggota.
        </p>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                <th className="py-2.5 pr-3">Tanggal</th>
                <th className="py-2.5 pr-3">ID Pembiayaan</th>
                <th className="py-2.5 pr-3">Pemohon</th>
                <th className="py-2.5 pr-3">Cicilan Ke</th>
                <th className="py-2.5 pr-3 text-right">Nominal</th>
                <th className="py-2.5 text-right">Sisa Tagihan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {riwayatAngsuran.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-sm text-slate-400">
                    Belum ada riwayat cicilan pembiayaan non-anggota.
                  </td>
                </tr>
              ) : (
                riwayatAngsuran.map((row) => (
                  <tr key={row.idAngsuran} className="hover:bg-[#F4FAF5]">
                    <td className="py-3 pr-3 text-xs text-slate-500">
                      {formatTanggalId(row.tanggal)}
                    </td>
                    <td className="py-3 pr-3 font-mono text-xs text-slate-600">
                      {row.idPembiayaan}
                    </td>
                    <td className="py-3 pr-3 font-semibold text-slate-900">
                      {row.namaPemohon}
                    </td>
                    <td className="py-3 pr-3 font-mono text-xs text-slate-700">
                      Ke-{row.angsuranKe}
                    </td>
                    <td className="py-3 pr-3 text-right font-mono font-bold tabular-nums text-[#1E5B2A]">
                      {rupiah(row.jumlah)}
                    </td>
                    <td className="py-3 text-right font-mono tabular-nums text-amber-700">
                      {rupiah(row.sisa)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Bayar Cicilan Non-Anggota */}
      {payTarget && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-t-3xl border border-slate-200 bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl sm:rounded-2xl sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h4 className="text-base font-bold text-slate-900">
                  Catat Cicilan Non-Anggota
                </h4>
                <p className="mt-0.5 text-xs text-slate-500">
                  {payTarget.namaPemohon} · {payTarget.namaBarang} ({payTarget.idPembiayaan})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPayTarget(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const val = Number(payAmount) || 0;
                if (val <= 0 || val > payTarget.sisa) return;
                onBayarAngsuran({
                  pembiayaan: payTarget,
                  jumlah: val,
                  catatKasMasuk: payCatatKasMasuk,
                });
                setPayTarget(null);
              }}
              className="mt-4 space-y-4"
            >
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
                Sisa Tagihan Saat Ini:{' '}
                <strong className="font-mono text-amber-700">{rupiah(payTarget.sisa)}</strong>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Nominal Pembayaran Cicilan (Rp)
                </label>
                <CurrencyInput
                  required
                  value={payAmount}
                  onValueChange={(digits) => setPayAmount(digits)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 font-mono text-sm text-slate-900"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const std = Math.round(
                        payTarget.totalPembiayaan / Math.max(payTarget.tenor, 1)
                      );
                      setPayAmount(String(Math.min(std || payTarget.sisa, payTarget.sisa)));
                    }}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    1x Cicilan
                  </button>
                  <button
                    type="button"
                    onClick={() => setPayAmount(String(payTarget.sisa))}
                    className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-100"
                  >
                    Lunasi Sisa ({rupiah(payTarget.sisa)})
                  </button>
                </div>
              </div>

              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={payCatatKasMasuk}
                  onChange={(e) => setPayCatatKasMasuk(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#1E5B2A]"
                />
                <span>
                  Catat penerimaan cicilan ini ke <strong>KasMasuk</strong> otomatis.
                </span>
              </label>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPayTarget(null)}
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={
                    (Number(payAmount) || 0) <= 0 ||
                    (Number(payAmount) || 0) > payTarget.sisa
                  }
                  className="rounded-xl bg-[#1E5B2A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#154620] disabled:opacity-50"
                >
                  Simpan Cicilan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Edit Pengajuan Sebelum ACC */}
      {editTarget && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-t-3xl border border-slate-200 bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl sm:rounded-2xl sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h4 className="text-base font-bold text-slate-900">
                  Edit Pengajuan Sebelum ACC
                </h4>
                <p className="mt-0.5 text-xs text-slate-500">
                  {editTarget.idPembiayaan} · Sesuaikan harga modal, margin, atau tenor sebelum disetujui.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!editNama.trim() || !editBarang.trim() || editNumericHarga <= 0) return;
                onUpdatePembiayaan({
                  ...editTarget,
                  namaPemohon: editNama.trim(),
                  nohp: editNohp.trim(),
                  namaBarang: editBarang.trim(),
                  hargaBarang: editNumericHarga,
                  marginPersen: editNumericMargin,
                  totalPembiayaan: editTotalPembiayaan,
                  tenor: editNumericTenor,
                  sisa: Math.max(editTotalPembiayaan - editTarget.totalDibayar, 0),
                });
                setEditTarget(null);
              }}
              className="mt-4 space-y-3"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Nama Pemohon
                  </label>
                  <input
                    type="text"
                    required
                    value={editNama}
                    onChange={(e) => setEditNama(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    No. HP / WhatsApp
                  </label>
                  <input
                    type="tel"
                    value={editNohp}
                    onChange={(e) => setEditNohp(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Nama Barang
                </label>
                <input
                  type="text"
                  required
                  value={editBarang}
                  onChange={(e) => setEditBarang(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Harga Beli / Modal (Rp)
                  </label>
                  <CurrencyInput
                    required
                    value={editHarga}
                    onValueChange={(digits) => setEditHarga(digits)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Margin (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    required
                    value={editMargin}
                    onChange={(e) => setEditMargin(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Tenor (Bulan)
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={editTenor}
                  onChange={(e) => setEditTenor(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900"
                />
              </div>

              {editNumericHarga > 0 && (
                <div className="space-y-1 rounded-xl border border-emerald-200 bg-[#F4FAF5] p-3 text-xs">
                  <div className="flex justify-between text-[#1E5B2A]">
                    <span>Margin ({editNumericMargin}%)</span>
                    <span className="font-mono font-bold">+ {rupiah(editNominalMargin)}</span>
                  </div>
                  <div className="flex justify-between font-bold text-[#103D1B]">
                    <span>Total Jual Baru</span>
                    <span className="font-mono">{rupiah(editTotalPembiayaan)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Cicilan / Bulan ({editNumericTenor}x)</span>
                    <span className="font-mono font-semibold">{rupiah(editEstimasiCicilan)}</span>
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setEditTarget(null)}
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={!editNama.trim() || !editBarang.trim() || editNumericHarga <= 0}
                  className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  Simpan Perubahan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
