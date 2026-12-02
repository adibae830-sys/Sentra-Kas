import React, { useState } from 'react';
import {
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Lock,
  LogOut,
  MessageCircle,
  QrCode,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingBag,
  UserPlus,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { formatTanggalId, rupiah } from '../lib/financeEngine';
import { extractSpreadsheetId } from '../lib/sheetsApi';
import { AppUser, FinanceDataset, NonAnggotaLookupResult } from '../types/finance';
import { CurrencyInput } from './CurrencyInput';
import { GoogleSignInButton } from './GoogleSignInButton';
import { PWAInstallButton } from './PWAInstallButton';

const NON_ANGGOTA_BANK_INFO = {
  bank: 'SeaBank',
  rekening: '901551447687',
  atasNama: 'Adi Supriyanto',
} as const;

const NON_ANGGOTA_QRIS_PATH = '/assets/aistudio/image_e0eba57e.png';

export interface SavedAppSessionHint {
  username: string;
  nama: string;
  role: string;
}

interface AuthGateProps {
  googleUser: User | null;
  needsGoogleAuth: boolean;
  isGoogleSigningIn: boolean;
  serviceAccountConfigured: boolean;
  isPortalSubmitting: boolean;
  spreadsheetInput: string;
  onSpreadsheetInputChange: (val: string) => void;
  onGoogleLogin: (forceAccountPicker?: boolean) => void;
  onGoogleLogout: () => void;
  savedSession: SavedAppSessionHint | null;
  onClearSavedSession: () => void;
  dataset: FinanceDataset | null;
  isLoadingSheet: boolean;
  sheetError: string | null;
  onReloadSheet: () => void;
  onRequestSetupDatabase: () => void;
  onAppLogin: (username: string, password: string) => void;
  onPortalLogin: (username: string, password: string) => Promise<void>;
  onRegisterMember: (payload: {
    nama: string;
    alamat: string;
    nohp: string;
    username: string;
    password: string;
  }) => void;
  onPortalRegister: (payload: {
    nama: string;
    alamat: string;
    nohp: string;
    username: string;
    password: string;
  }) => Promise<boolean>;
  onNonAnggotaApply?: (payload: {
    namaPemohon: string;
    nohp: string;
    namaBarang: string;
    hargaBarang: number;
    tenor: number;
  }) => Promise<{
    ok: boolean;
    idPembiayaan?: string;
    totalPembiayaan?: number;
    estimasiCicilan?: number;
    error?: string;
  }>;
  onNonAnggotaCheck?: (payload: {
    idPembiayaan: string;
    nohp: string;
  }) => Promise<{ ok: boolean; data?: NonAnggotaLookupResult; error?: string }>;
  onNonAnggotaPayConfirm?: (payload: {
    idPembiayaan: string;
    nohp: string;
    jumlah: number;
    metodeBayar: string;
    keterangan: string;
  }) => Promise<{ ok: boolean; idKonfirmasi?: string; error?: string }>;
  loginError: string | null;
}

export const AuthGate: React.FC<AuthGateProps> = ({
  googleUser,
  needsGoogleAuth,
  isGoogleSigningIn,
  serviceAccountConfigured,
  isPortalSubmitting,
  spreadsheetInput,
  onSpreadsheetInputChange,
  onGoogleLogin,
  onGoogleLogout,
  savedSession,
  onClearSavedSession,
  dataset,
  isLoadingSheet,
  sheetError,
  onReloadSheet,
  onRequestSetupDatabase,
  onAppLogin,
  onPortalLogin,
  onRegisterMember,
  onPortalRegister,
  onNonAnggotaApply,
  onNonAnggotaCheck,
  onNonAnggotaPayConfirm,
  loginError,
}) => {
  const urlSearchParams =
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const initialMode: 'login' | 'register' | 'nonAnggota' | 'cekCicilan' =
    urlSearchParams?.get('cek-cicilan') === 'non-anggota'
      ? 'cekCicilan'
      : urlSearchParams?.get('pengajuan') === 'non-anggota'
        ? 'nonAnggota'
        : 'login';

  const [mode, setMode] = useState<'login' | 'register' | 'nonAnggota' | 'cekCicilan'>(initialMode);
  const [preferGoogleAuth, setPreferGoogleAuth] = useState(false);
  const [showSheetSettings, setShowSheetSettings] = useState(false);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  const [regNama, setRegNama] = useState('');
  const [regAlamat, setRegAlamat] = useState('');
  const [regNohp, setRegNohp] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');

  const [naNama, setNaNama] = useState('');
  const [naNohp, setNaNohp] = useState('');
  const [naBarang, setNaBarang] = useState('');
  const [naHarga, setNaHarga] = useState('');
  const [naTenor, setNaTenor] = useState('6');
  const [naError, setNaError] = useState<string | null>(null);
  const [naSuccess, setNaSuccess] = useState<{
    idPembiayaan: string;
    namaPemohon: string;
    namaBarang: string;
    totalPembiayaan: number;
    estimasiCicilan: number;
    tenor: number;
  } | null>(null);

  const [cekId, setCekId] = useState(() => urlSearchParams?.get('id') || '');
  const [cekNohp, setCekNohp] = useState('');
  const [cekError, setCekError] = useState<string | null>(null);
  const [cekResult, setCekResult] = useState<NonAnggotaLookupResult | null>(null);
  const [payJumlah, setPayJumlah] = useState('');
  const [payMetode, setPayMetode] = useState<'Transfer Bank' | 'QRIS'>('Transfer Bank');
  const [payKeterangan, setPayKeterangan] = useState('');
  const [paySuccessId, setPaySuccessId] = useState<string | null>(null);
  const [payError, setPayError] = useState<string | null>(null);
  const [copiedRek, setCopiedRek] = useState(false);
  const [showQrisPreview, setShowQrisPreview] = useState(false);

  const resolvedId = extractSpreadsheetId(spreadsheetInput);
  const missingCoreTabs = dataset
    ? ['Users', 'Anggota', 'KasMasuk', 'KasKeluar', 'Pinjaman', 'Angsuran'].filter(
        (t) => !dataset.availableTabs.includes(t)
      )
    : [];

  // Direct password login without Google popup whenever backend Service Account is configured
  const useDirectPortal = serviceAccountConfigured && !preferGoogleAuth && needsGoogleAuth;

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (useDirectPortal) {
      await onPortalLogin(username, password);
    } else {
      onAppLogin(username, password);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      nama: regNama,
      alamat: regAlamat,
      nohp: regNohp,
      username: regUsername,
      password: regPassword,
    };
    if (useDirectPortal) {
      const ok = await onPortalRegister(payload);
      if (ok) {
        setUsername(regUsername);
        setPassword('');
        setRegNama('');
        setRegAlamat('');
        setRegNohp('');
        setRegUsername('');
        setRegPassword('');
        setMode('login');
      }
    } else {
      onRegisterMember(payload);
    }
  };

  const naNumericHarga = Number(naHarga) || 0;
  const naNumericTenor = Math.max(Math.round(Number(naTenor) || 0), 1);
  const naNominalMargin = Math.round((naNumericHarga * 20) / 100);
  const naTotalPembiayaan = naNumericHarga + naNominalMargin;
  const naEstimasiCicilan =
    naNumericTenor > 0 ? Math.round(naTotalPembiayaan / naNumericTenor) : 0;

  const handleNonAnggotaSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onNonAnggotaApply) return;
    setNaError(null);
    if (!naNama.trim() || !naNohp.trim() || !naBarang.trim() || naNumericHarga <= 0) {
      setNaError('Lengkapi nama, nomor WhatsApp, nama barang, dan perkiraan harga barang.');
      return;
    }
    const res = await onNonAnggotaApply({
      namaPemohon: naNama.trim(),
      nohp: naNohp.trim(),
      namaBarang: naBarang.trim(),
      hargaBarang: naNumericHarga,
      tenor: naNumericTenor,
    });
    if (!res.ok) {
      setNaError(res.error || 'Gagal mengirim pengajuan pembiayaan.');
      return;
    }
    setNaSuccess({
      idPembiayaan: res.idPembiayaan || 'PBN',
      namaPemohon: naNama.trim(),
      namaBarang: naBarang.trim(),
      totalPembiayaan: res.totalPembiayaan ?? naTotalPembiayaan,
      estimasiCicilan: res.estimasiCicilan ?? naEstimasiCicilan,
      tenor: naNumericTenor,
    });
    setNaNama('');
    setNaNohp('');
    setNaBarang('');
    setNaHarga('');
  };

  const handleCekCicilanSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onNonAnggotaCheck) return;
    setCekError(null);
    setPayError(null);
    setPaySuccessId(null);
    const res = await onNonAnggotaCheck({
      idPembiayaan: cekId.trim(),
      nohp: cekNohp.trim(),
    });
    if (!res.ok || !res.data) {
      setCekResult(null);
      setCekError(res.error || 'Data cicilan tidak ditemukan.');
      return;
    }
    setCekResult(res.data);
    const defaultPay = Math.min(
      res.data.contract.cicilanPerBulan || res.data.contract.sisa,
      res.data.contract.sisa
    );
    setPayJumlah(defaultPay > 0 ? String(defaultPay) : '');
  };

  const handleSetorCicilanNonAnggota = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onNonAnggotaPayConfirm || !cekResult) return;
    setPayError(null);
    setPaySuccessId(null);
    const nominal = Number(payJumlah) || 0;
    if (nominal <= 0 || nominal > cekResult.contract.sisa) {
      setPayError(`Nominal harus antara Rp 1 s.d. ${rupiah(cekResult.contract.sisa)}.`);
      return;
    }
    const res = await onNonAnggotaPayConfirm({
      idPembiayaan: cekResult.contract.idPembiayaan,
      nohp: cekNohp.trim(),
      jumlah: nominal,
      metodeBayar: payMetode,
      keterangan: payKeterangan.trim(),
    });
    if (!res.ok) {
      setPayError(res.error || 'Gagal mengirim konfirmasi cicilan.');
      return;
    }
    setPaySuccessId(res.idKonfirmasi || 'KNON');
    setPayKeterangan('');
    if (onNonAnggotaCheck) {
      const refreshed = await onNonAnggotaCheck({
        idPembiayaan: cekResult.contract.idPembiayaan,
        nohp: cekNohp.trim(),
      });
      if (refreshed.ok && refreshed.data) {
        setCekResult(refreshed.data);
      }
    }
  };

  const handleCopyRek = async () => {
    try {
      await navigator.clipboard.writeText(NON_ANGGOTA_BANK_INFO.rekening);
      setCopiedRek(true);
      setTimeout(() => setCopiedRek(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const quickUsers: AppUser[] = dataset?.users.filter((u) => u.status === 'Aktif') || [];

  return (
    <div className="flex min-h-dvh flex-col justify-between bg-[#F4F6F3]">
      {/* Full-Bleed KSP SENTRA Forest Green Top Backdrop */}
      <div>
        <header className="relative overflow-hidden rounded-b-[2rem] bg-gradient-to-br from-[#103D1B] via-[#1B5727] to-[#287336] px-5 pt-[calc(1.25rem+env(safe-area-inset-top))] pb-16 text-white shadow-md sm:px-8 sm:pt-8 sm:pb-20">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-20 -right-16 h-64 w-64 rounded-full bg-white/[0.06]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 -left-16 h-56 w-56 rounded-full bg-amber-400/[0.06]"
          />

          <div className="relative mx-auto flex w-full max-w-md items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-13 w-13 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-amber-300/60 bg-[#F7F5EE] p-1 shadow-md sm:h-14 sm:w-14">
                <img
                  src="/assets/aistudio/image_1d167c98.png"
                  alt="Logo KSP SENTRA Bersama Membangun Umat"
                  className="h-full w-full object-contain"
                />
              </div>
              <div>
                <p className="text-base font-extrabold tracking-tight text-white sm:text-lg">
                  KSP SENTRA
                </p>
                <p className="text-[11px] font-semibold text-amber-300 sm:text-xs">
                  Bersama Membangun Umat
                </p>
              </div>
            </div>

            <PWAInstallButton />
          </div>

          <div className="relative mx-auto mt-6 w-full max-w-md sm:mt-8">
            <p className="text-[11px] font-bold tracking-[0.14em] text-amber-300 uppercase">
              {useDirectPortal && (mode === 'nonAnggota' || mode === 'cekCicilan')
                ? 'Pembiayaan Pembelian Barang'
                : 'Portal Keuangan Anggota'}
            </p>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              {useDirectPortal && mode === 'nonAnggota'
                ? 'Pengajuan Non-Anggota'
                : useDirectPortal && mode === 'cekCicilan'
                  ? 'Cek & Bayar Cicilan'
                  : savedSession
                    ? `Halo, ${savedSession.nama}`
                    : 'Selamat Datang'}
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-emerald-50/90 sm:text-sm">
              {useDirectPortal
                ? mode === 'nonAnggota'
                  ? 'Ajukan pembiayaan pembelian barang tanpa perlu mendaftar sebagai anggota.'
                  : mode === 'cekCicilan'
                    ? 'Pantau sisa tagihan dan kirim konfirmasi setoran cicilan Anda.'
                    : 'Masuk langsung dengan username & password akun Anda.'
                : needsGoogleAuth
                  ? 'Masuk dengan akun Google untuk mengakses buku kas & mutasi.'
                  : 'Silakan masuk menggunakan akun peran Anda.'}
            </p>
          </div>
        </header>

        {/* Overlapping Floating Card */}
        <main className="relative z-10 mx-auto -mt-10 w-full max-w-md px-4 sm:px-0">
          <div className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white p-5 shadow-xl shadow-[#103D1B]/10 sm:p-6">
            {useDirectPortal ? (
              <div className="space-y-4">
                {mode === 'login' ? (
                  <form onSubmit={handleLoginSubmit} className="space-y-3.5">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Username
                      </label>
                      <input
                        type="text"
                        required
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="Masukkan username"
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Password / PIN
                      </label>
                      <input
                        type="password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Masukkan password"
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900"
                      />
                    </div>

                    {loginError && (
                      <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                        {loginError}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={isPortalSubmitting}
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#1E5B2A] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#154620] disabled:opacity-60"
                    >
                      {isPortalSubmitting ? 'Memeriksa...' : 'Masuk'}
                      <ArrowRight className="h-4 w-4" />
                    </button>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                      <button
                        type="button"
                        onClick={() => setMode('register')}
                        className="inline-flex items-center gap-1.5 font-semibold text-[#1E5B2A] hover:underline"
                      >
                        <UserPlus className="h-3.5 w-3.5" />
                        Daftar Anggota Baru
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreferGoogleAuth(true)}
                        className="font-medium text-slate-500 hover:text-slate-800 hover:underline"
                      >
                        Login via Google Admin
                      </button>
                    </div>

                    {(onNonAnggotaApply || onNonAnggotaCheck) && (
                      <div className="space-y-2 border-t border-slate-100 pt-3">
                        <p className="text-center text-[11px] font-semibold text-slate-400">
                          Layanan Khusus Non-Anggota
                        </p>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {onNonAnggotaApply && (
                            <button
                              type="button"
                              onClick={() => {
                                setNaError(null);
                                setNaSuccess(null);
                                setMode('nonAnggota');
                              }}
                              className="flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-[#F4FAF5] px-3 py-2.5 text-xs font-semibold text-[#1E5B2A] transition-colors hover:bg-[#EAF4EC]"
                            >
                              <ShoppingBag className="h-3.5 w-3.5 shrink-0" />
                              Ajukan Barang
                            </button>
                          )}
                          {onNonAnggotaCheck && (
                            <button
                              type="button"
                              onClick={() => {
                                setCekError(null);
                                setPayError(null);
                                setPaySuccessId(null);
                                setMode('cekCicilan');
                              }}
                              className="flex items-center justify-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50/80 px-3 py-2.5 text-xs font-semibold text-amber-900 transition-colors hover:bg-amber-100/80"
                            >
                              <CreditCard className="h-3.5 w-3.5 shrink-0" />
                              Cek &amp; Bayar Cicilan
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </form>
                ) : mode === 'register' ? (
                  <form onSubmit={handleRegisterSubmit} className="space-y-3">
                    <p className="text-sm font-bold text-slate-900">Daftar Anggota Baru</p>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Nama Lengkap
                      </label>
                      <input
                        type="text"
                        required
                        value={regNama}
                        onChange={(e) => setRegNama(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          No HP / WhatsApp
                        </label>
                        <input
                          type="tel"
                          required
                          value={regNohp}
                          onChange={(e) => setRegNohp(e.target.value)}
                          placeholder="0812..."
                          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Alamat
                        </label>
                        <input
                          type="text"
                          value={regAlamat}
                          onChange={(e) => setRegAlamat(e.target.value)}
                          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Username
                        </label>
                        <input
                          type="text"
                          required
                          value={regUsername}
                          onChange={(e) => setRegUsername(e.target.value)}
                          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Password
                        </label>
                        <input
                          type="password"
                          required
                          value={regPassword}
                          onChange={(e) => setRegPassword(e.target.value)}
                          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                        />
                      </div>
                    </div>

                    {loginError && (
                      <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                        {loginError}
                      </div>
                    )}

                    <div className="flex items-center gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => setMode('login')}
                        disabled={isPortalSubmitting}
                        className="min-h-[44px] flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Kembali
                      </button>
                      <button
                        type="submit"
                        disabled={isPortalSubmitting}
                        className="min-h-[44px] flex-1 rounded-xl bg-[#1E5B2A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#154620] disabled:opacity-60"
                      >
                        {isPortalSubmitting ? 'Mendaftar...' : 'Daftar'}
                      </button>
                    </div>
                  </form>
                ) : mode === 'nonAnggota' && naSuccess ? (
                  <div className="space-y-4">
                    <div className="rounded-2xl border border-emerald-200 bg-[#F4FAF5] p-4 text-center">
                      <CheckCircle2 className="mx-auto h-9 w-9 text-[#1E5B2A]" />
                      <h3 className="mt-2 text-base font-bold text-[#103D1B]">
                        Pengajuan Berhasil Dikirim!
                      </h3>
                      <p className="mt-1 text-xs text-slate-600">
                        Permohonan Anda atas nama <strong>{naSuccess.namaPemohon}</strong> telah diteruskan ke Administrator KSP SENTRA.
                      </p>
                      <div className="mt-3 space-y-1 rounded-xl border border-emerald-200/80 bg-white p-3 text-left text-xs">
                        <div className="flex justify-between">
                          <span className="text-slate-500">ID Pengajuan</span>
                          <span className="font-mono font-bold text-slate-900">
                            {naSuccess.idPembiayaan}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Barang</span>
                          <span className="font-semibold text-slate-900">
                            {naSuccess.namaBarang}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Total Pembiayaan</span>
                          <span className="font-mono font-bold text-[#1E5B2A]">
                            {rupiah(naSuccess.totalPembiayaan)}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">
                            Estimasi Cicilan ({naSuccess.tenor}x)
                          </span>
                          <span className="font-mono font-bold text-slate-900">
                            {rupiah(naSuccess.estimasiCicilan)} / bln
                          </span>
                        </div>
                      </div>
                      <p className="mt-3 text-[11px] text-slate-500">
                        Admin akan menghubungi nomor WhatsApp Anda setelah meninjau pengajuan.
                      </p>
                    </div>

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setNaSuccess(null)}
                        className="min-h-[42px] flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Ajukan Barang Lain
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setNaSuccess(null);
                          setMode('login');
                        }}
                        className="min-h-[42px] flex-1 rounded-xl bg-[#1E5B2A] px-3 py-2 text-xs font-semibold text-white hover:bg-[#154620]"
                      >
                        Halaman Masuk
                      </button>
                    </div>
                  </div>
                ) : mode === 'nonAnggota' ? (
                  <form onSubmit={handleNonAnggotaSubmit} className="space-y-3">
                    <div className="flex items-center gap-2">
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EAF4EC] text-[#1E5B2A]">
                        <ShoppingBag className="h-4 w-4" />
                      </span>
                      <div>
                        <p className="text-sm font-bold text-slate-900">
                          Pengajuan Pembiayaan Barang
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Khusus non-anggota · Tanpa perlu login akun
                        </p>
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Nama Lengkap Pemohon
                      </label>
                      <input
                        type="text"
                        required
                        value={naNama}
                        onChange={(e) => setNaNama(e.target.value)}
                        placeholder="Contoh: Budi Santoso"
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        No. HP / WhatsApp Aktif
                      </label>
                      <input
                        type="tel"
                        required
                        value={naNohp}
                        onChange={(e) => setNaNohp(e.target.value)}
                        placeholder="0812xxxxxxxx"
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Nama / Spesifikasi Barang yang Diajukan
                      </label>
                      <input
                        type="text"
                        required
                        value={naBarang}
                        onChange={(e) => setNaBarang(e.target.value)}
                        placeholder="Contoh: Kulkas 2 Pintu / Laptop / HP"
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Perkiraan Harga Barang (Rp)
                        </label>
                        <CurrencyInput
                          required
                          value={naHarga}
                          onValueChange={(digits) => setNaHarga(digits)}
                          placeholder="2.000.000"
                          className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Tenor Cicilan (Bulan)
                        </label>
                        <select
                          value={naTenor}
                          onChange={(e) => setNaTenor(e.target.value)}
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                        >
                          <option value="3">3 Bulan</option>
                          <option value="6">6 Bulan</option>
                          <option value="10">10 Bulan</option>
                          <option value="12">12 Bulan</option>
                          <option value="18">18 Bulan</option>
                          <option value="24">24 Bulan</option>
                        </select>
                      </div>
                    </div>

                    {naNumericHarga > 0 && (
                      <div className="space-y-1 rounded-xl border border-emerald-200 bg-[#F4FAF5] p-3 text-xs">
                        <div className="flex justify-between text-slate-600">
                          <span>Perkiraan Harga Barang</span>
                          <span className="font-mono font-semibold text-slate-900">
                            {rupiah(naNumericHarga)}
                          </span>
                        </div>
                        <div className="flex justify-between text-[#1E5B2A]">
                          <span>Margin Pembiayaan (20%)</span>
                          <span className="font-mono font-bold">+ {rupiah(naNominalMargin)}</span>
                        </div>
                        <div className="flex justify-between border-t border-emerald-200/80 pt-1 font-bold text-[#103D1B]">
                          <span>Estimasi Cicilan ({naNumericTenor} bln)</span>
                          <span className="font-mono">{rupiah(naEstimasiCicilan)} / bln</span>
                        </div>
                      </div>
                    )}

                    {naError && (
                      <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                        {naError}
                      </div>
                    )}

                    <div className="flex items-center gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => setMode('login')}
                        disabled={isPortalSubmitting}
                        className="min-h-[44px] flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Kembali
                      </button>
                      <button
                        type="submit"
                        disabled={isPortalSubmitting}
                        className="min-h-[44px] flex-1 rounded-xl bg-[#1E5B2A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#154620] disabled:opacity-60"
                      >
                        {isPortalSubmitting ? 'Mengirim...' : 'Kirim Pengajuan'}
                      </button>
                    </div>
                  </form>
                ) : mode === 'cekCicilan' ? (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-800">
                          <CreditCard className="h-4 w-4" />
                        </span>
                        <div>
                          <p className="text-sm font-bold text-slate-900">
                            Cek &amp; Setor Cicilan Non-Anggota
                          </p>
                          <p className="text-[11px] text-slate-500">
                            Masukkan No. Kontrak &amp; No. HP terdaftar
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setMode('login')}
                        className="text-xs font-semibold text-slate-500 hover:text-slate-800 hover:underline"
                      >
                        Masuk
                      </button>
                    </div>

                    <form onSubmit={handleCekCicilanSubmit} className="space-y-2.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                          No. Kontrak / ID Pembiayaan
                        </label>
                        <input
                          type="text"
                          required
                          value={cekId}
                          onChange={(e) => setCekId(e.target.value)}
                          placeholder="Contoh: PBN-173..."
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                          No. HP / WhatsApp Saat Pengajuan
                        </label>
                        <input
                          type="tel"
                          required
                          value={cekNohp}
                          onChange={(e) => setCekNohp(e.target.value)}
                          placeholder="0812xxxxxxxx"
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900"
                        />
                      </div>
                      {cekError && (
                        <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                          {cekError}
                        </div>
                      )}
                      <button
                        type="submit"
                        disabled={isPortalSubmitting}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#1E5B2A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#154620] disabled:opacity-60"
                      >
                        <Search className="h-3.5 w-3.5" />
                        {isPortalSubmitting ? 'Mencari Data...' : 'Cek Tagihan Cicilan'}
                      </button>
                    </form>

                    {cekResult && (
                      <div className="space-y-4">
                        <div className="rounded-2xl border border-emerald-200 bg-[#F4FAF5] p-3.5 text-xs">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="font-bold text-[#103D1B]">
                                {cekResult.contract.namaPemohon}
                              </p>
                              <p className="text-[11px] text-slate-600">
                                {cekResult.contract.namaBarang} · {cekResult.contract.idPembiayaan}
                              </p>
                            </div>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                                cekResult.contract.status === 'Berjalan'
                                  ? 'bg-emerald-100 text-[#103D1B]'
                                  : cekResult.contract.status === 'Lunas'
                                    ? 'bg-emerald-600 text-white'
                                    : cekResult.contract.status === 'Ditolak'
                                      ? 'bg-red-100 text-red-700'
                                      : 'bg-amber-100 text-amber-900'
                              }`}
                            >
                              {cekResult.contract.status}
                            </span>
                          </div>

                          <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl border border-emerald-200/80 bg-white p-2.5 text-center">
                            <div>
                              <p className="text-[10px] text-slate-500">Total Tagihan</p>
                              <p className="font-mono text-[11px] font-bold text-slate-900">
                                {rupiah(cekResult.contract.totalPembiayaan)}
                              </p>
                            </div>
                            <div>
                              <p className="text-[10px] text-slate-500">Sudah Bayar</p>
                              <p className="font-mono text-[11px] font-bold text-[#1E5B2A]">
                                {rupiah(cekResult.contract.totalDibayar)}
                              </p>
                            </div>
                            <div>
                              <p className="text-[10px] text-slate-500">Sisa</p>
                              <p className="font-mono text-[11px] font-bold text-amber-700">
                                {rupiah(cekResult.contract.sisa)}
                              </p>
                            </div>
                          </div>
                          <p className="mt-2 text-[11px] text-slate-600">
                            Cicilan normal: <strong className="font-mono">{rupiah(cekResult.contract.cicilanPerBulan)}</strong> / bln ({cekResult.contract.tenor} bln)
                          </p>
                        </div>

                        {cekResult.contract.status === 'Berjalan' &&
                          cekResult.contract.sisa > 0 &&
                          onNonAnggotaPayConfirm && (
                            <form
                              onSubmit={handleSetorCicilanNonAnggota}
                              className="space-y-3 rounded-2xl border border-slate-200 bg-white p-3.5"
                            >
                              <p className="text-xs font-bold text-slate-900">
                                Setor &amp; Konfirmasi Cicilan
                              </p>

                              {/* Rekening & QRIS Info */}
                              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-[11px]">
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-2">
                                    <Building2 className="h-4 w-4 text-[#1E5B2A]" />
                                    <div>
                                      <p className="font-bold text-slate-900">
                                        {NON_ANGGOTA_BANK_INFO.bank} · {NON_ANGGOTA_BANK_INFO.rekening}
                                      </p>
                                      <p className="text-slate-500">
                                        a.n. {NON_ANGGOTA_BANK_INFO.atasNama}
                                      </p>
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={handleCopyRek}
                                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2 py-1 text-[10px] font-semibold text-slate-700 hover:bg-slate-100"
                                  >
                                    {copiedRek ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                                    {copiedRek ? 'Disalin' : 'Salin'}
                                  </button>
                                </div>

                                <div className="flex items-center justify-between border-t border-slate-200 pt-2">
                                  <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                                    <QrCode className="h-3.5 w-3.5 text-[#1E5B2A]" />
                                    QRIS KSP SENTRA
                                  </span>
                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => setShowQrisPreview((v) => !v)}
                                      className="font-semibold text-[#1E5B2A] hover:underline"
                                    >
                                      {showQrisPreview ? 'Tutup QRIS' : 'Lihat QRIS'}
                                    </button>
                                    <a
                                      href={NON_ANGGOTA_QRIS_PATH}
                                      download="QRIS-KSP-SENTRA.png"
                                      className="inline-flex items-center gap-0.5 font-semibold text-slate-600 hover:underline"
                                    >
                                      <Download className="h-3 w-3" />
                                      Unduh
                                    </a>
                                  </div>
                                </div>
                                {showQrisPreview && (
                                  <div className="flex justify-center rounded-xl bg-white p-2">
                                    <img
                                      src={NON_ANGGOTA_QRIS_PATH}
                                      alt="QRIS KSP SENTRA"
                                      className="max-h-56 w-auto rounded-lg object-contain"
                                    />
                                  </div>
                                )}
                              </div>

                              <div>
                                <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                                  Nominal yang Ditransfer (Rp)
                                </label>
                                <CurrencyInput
                                  required
                                  value={payJumlah}
                                  onValueChange={(digits) => setPayJumlah(digits)}
                                  className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900"
                                />
                                <div className="mt-1.5 flex flex-wrap gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPayJumlah(
                                        String(
                                          Math.min(
                                            cekResult.contract.cicilanPerBulan ||
                                              cekResult.contract.sisa,
                                            cekResult.contract.sisa
                                          )
                                        )
                                      )
                                    }
                                    className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] font-semibold text-slate-700 hover:bg-slate-100"
                                  >
                                    1x Cicilan ({rupiah(Math.min(cekResult.contract.cicilanPerBulan, cekResult.contract.sisa))})
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setPayJumlah(String(cekResult.contract.sisa))}
                                    className="rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 text-[10px] font-semibold text-amber-900 hover:bg-amber-100"
                                  >
                                    Lunasi Sisa
                                  </button>
                                </div>
                              </div>

                              <div className="grid grid-cols-2 gap-2">
                                {(['Transfer Bank', 'QRIS'] as const).map((m) => (
                                  <button
                                    key={m}
                                    type="button"
                                    onClick={() => setPayMetode(m)}
                                    className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                                      payMetode === m
                                        ? 'border-[#1E5B2A] bg-[#EAF4EC] text-[#1E5B2A]'
                                        : 'border-slate-200 bg-white text-slate-600'
                                    }`}
                                  >
                                    {m}
                                  </button>
                                ))}
                              </div>

                              <div>
                                <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                                  Catatan / Atas Nama Pengirim (Opsional)
                                </label>
                                <input
                                  type="text"
                                  value={payKeterangan}
                                  onChange={(e) => setPayKeterangan(e.target.value)}
                                  placeholder="Misal: Transfer a.n. Budi jam 14:15"
                                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                                />
                              </div>

                              {payError && (
                                <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                                  {payError}
                                </div>
                              )}
                              {paySuccessId && (
                                <div className="rounded-xl border border-emerald-200 bg-[#F4FAF5] px-3 py-2 text-xs font-medium text-[#103D1B]">
                                  Konfirmasi pembayaran ({paySuccessId}) terkirim! Menunggu verifikasi Admin.
                                </div>
                              )}

                              <button
                                type="submit"
                                disabled={isPortalSubmitting}
                                className="w-full rounded-xl bg-[#1E5B2A] px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-[#154620] disabled:opacity-60"
                              >
                                {isPortalSubmitting ? 'Mengirim...' : 'Kirim Konfirmasi Cicilan'}
                              </button>
                            </form>
                          )}

                        {/* Pending / Recent Confirmations */}
                        {cekResult.riwayatKonfirmasi.length > 0 && (
                          <div className="space-y-1.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-3 text-xs">
                            <p className="font-bold text-slate-800">Status Konfirmasi Setoran</p>
                            {cekResult.riwayatKonfirmasi.slice(0, 4).map((k) => (
                              <div
                                key={k.idKonfirmasi}
                                className="flex items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-2 text-[11px] ring-1 ring-slate-200/80"
                              >
                                <div>
                                  <p className="font-mono font-bold text-slate-900">
                                    {rupiah(k.jumlah)} · {k.metodeBayar}
                                  </p>
                                  <p className="text-[10px] text-slate-500">
                                    {formatTanggalId(k.tanggal)}
                                  </p>
                                </div>
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                    k.status === 'Dikonfirmasi'
                                      ? 'bg-emerald-100 text-[#103D1B]'
                                      : k.status === 'Ditolak'
                                        ? 'bg-red-100 text-red-700'
                                        : 'bg-amber-100 text-amber-900'
                                  }`}
                                >
                                  {k.status}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Confirmed Installment History */}
                        <div className="space-y-1.5 rounded-2xl border border-slate-200 bg-white p-3 text-xs">
                          <p className="font-bold text-slate-800">Riwayat Cicilan Terverifikasi</p>
                          {cekResult.riwayatAngsuran.length === 0 ? (
                            <p className="py-2 text-center text-[11px] text-slate-400">
                              Belum ada cicilan yang terverifikasi.
                            </p>
                          ) : (
                            cekResult.riwayatAngsuran.map((a) => (
                              <div
                                key={a.idAngsuran}
                                className="flex items-center justify-between border-b border-slate-100 py-1.5 text-[11px] last:border-none"
                              >
                                <div>
                                  <p className="font-semibold text-slate-800">
                                    Cicilan Ke-{a.angsuranKe}
                                  </p>
                                  <p className="text-[10px] text-slate-500">
                                    {formatTanggalId(a.tanggal)}
                                  </p>
                                </div>
                                <div className="text-right">
                                  <p className="font-mono font-bold text-[#1E5B2A]">
                                    {rupiah(a.jumlah)}
                                  </p>
                                  <p className="font-mono text-[10px] text-slate-500">
                                    Sisa {rupiah(a.sisa)}
                                  </p>
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                ) : null}
              </div>
            ) : needsGoogleAuth ? (
              <div className="space-y-4">
                {savedSession && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-[#EAF4EC]/70 px-3.5 py-2.5 text-xs">
                    <span className="font-semibold text-[#103D1B]">
                      Sesi tersimpan: {savedSession.role}
                    </span>
                    <button
                      type="button"
                      onClick={onClearSavedSession}
                      className="font-medium text-slate-500 hover:text-slate-900 hover:underline"
                    >
                      Keluar
                    </button>
                  </div>
                )}

                <GoogleSignInButton
                  onClick={() => onGoogleLogin(false)}
                  disabled={isGoogleSigningIn}
                  label={
                    isGoogleSigningIn
                      ? 'Menyambungkan...'
                      : savedSession
                        ? `Lanjutkan sebagai ${savedSession.role}`
                        : googleUser?.email
                          ? `Masuk sebagai ${googleUser.email}`
                          : 'Masuk dengan Google'
                  }
                />

                {googleUser && (
                  <div className="text-center">
                    <button
                      type="button"
                      onClick={() => onGoogleLogin(true)}
                      className="text-xs font-semibold text-[#1E5B2A] hover:underline"
                    >
                      Ganti akun Google lain
                    </button>
                  </div>
                )}

                {serviceAccountConfigured && (
                  <div className="text-center">
                    <button
                      type="button"
                      onClick={() => setPreferGoogleAuth(false)}
                      className="text-xs font-semibold text-slate-600 hover:text-[#1E5B2A] hover:underline"
                    >
                      ← Kembali ke Login Username & Password
                    </button>
                  </div>
                )}

                {sheetError && (
                  <div className="space-y-1.5 rounded-xl border border-red-200 bg-red-50 p-3 text-xs leading-relaxed text-red-700">
                    <p>{sheetError}</p>
                    <p className="text-[11px] text-red-600/90">
                      Jika muncul error <strong>403: access_denied</strong>, email Google anggota perlu didaftarkan di <em>Test users</em> Google Cloud Console, atau aktifkan Service Account agar anggota cukup login pakai Username &amp; Password.
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                {/* Compact Connected Google Bar */}
                <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-xs">
                  <div className="flex min-w-0 items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900">
                        {dataset?.spreadsheetTitle || 'Buku Kas Terhubung'}
                      </p>
                      <p className="truncate text-[11px] text-slate-500">
                        {googleUser?.email}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={onReloadSheet}
                      disabled={isLoadingSheet}
                      title="Muat ulang data"
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200/70 hover:text-[#1E5B2A]"
                      aria-label="Sinkronkan ulang"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${isLoadingSheet ? 'animate-spin' : ''}`}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={onGoogleLogout}
                      title="Ganti akun Google"
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200/70 hover:text-red-600"
                      aria-label="Ganti akun Google"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {isLoadingSheet && (
                  <div className="rounded-xl border border-emerald-200 bg-[#EAF4EC]/60 py-6 text-center text-xs font-medium text-[#1E5B2A]">
                    Memuat data buku kas...
                  </div>
                )}

                {sheetError && (
                  <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                    {sheetError}
                  </div>
                )}

                {dataset &&
                  !isLoadingSheet &&
                  !sheetError &&
                  (missingCoreTabs.length > 0 ||
                    !dataset.availableTabs.includes('LaporanBulanan') ||
                    dataset.users.length === 0) && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs">
                      <p className="font-semibold text-amber-900">
                        Struktur tab sheet belum lengkap atau akun admin belum ada.
                      </p>
                      <button
                        type="button"
                        onClick={onRequestSetupDatabase}
                        className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                      >
                        Setup Sheet & Admin Otomatis
                      </button>
                    </div>
                  )}

                {/* Role Sign-In or Member Registration */}
                {dataset && !isLoadingSheet && (
                  <>
                    {mode === 'login' ? (
                      <form onSubmit={handleLoginSubmit} className="space-y-3.5">
                        <div>
                          <label className="mb-1 block text-xs font-semibold text-slate-700">
                            Username
                          </label>
                          <input
                            type="text"
                            required
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            placeholder="Masukkan username"
                            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900"
                          />
                        </div>

                        <div>
                          <label className="mb-1 block text-xs font-semibold text-slate-700">
                            Password / PIN
                          </label>
                          <input
                            type="password"
                            required
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Masukkan password"
                            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900"
                          />
                        </div>

                        {quickUsers.length > 0 && (
                          <div>
                            <p className="mb-1.5 text-[11px] font-medium text-slate-400">
                              Pilih cepat akun:
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              {quickUsers.slice(0, 6).map((u) => (
                                <button
                                  key={u.username}
                                  type="button"
                                  onClick={() => setUsername(u.username)}
                                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                                    username === u.username
                                      ? 'border-[#1E5B2A] bg-[#EAF4EC] text-[#1E5B2A]'
                                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                                  }`}
                                >
                                  {u.nama}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        {loginError && (
                          <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                            {loginError}
                          </div>
                        )}

                        <button
                          type="submit"
                          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#1E5B2A] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#154620]"
                        >
                          Masuk
                          <ArrowRight className="h-4 w-4" />
                        </button>

                        <div className="pt-1 text-center">
                          <button
                            type="button"
                            onClick={() => setMode('register')}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E5B2A] hover:underline"
                          >
                            <UserPlus className="h-3.5 w-3.5" />
                            Daftar Anggota Baru
                          </button>
                        </div>
                      </form>
                    ) : (
                      <form onSubmit={handleRegisterSubmit} className="space-y-3">
                        <p className="text-sm font-bold text-slate-900">
                          Daftar Anggota Baru
                        </p>

                        <div>
                          <label className="mb-1 block text-xs font-semibold text-slate-700">
                            Nama Lengkap
                          </label>
                          <input
                            type="text"
                            required
                            value={regNama}
                            onChange={(e) => setRegNama(e.target.value)}
                            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                          />
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div>
                            <label className="mb-1 block text-xs font-semibold text-slate-700">
                              No HP / WhatsApp
                            </label>
                            <input
                              type="tel"
                              required
                              value={regNohp}
                              onChange={(e) => setRegNohp(e.target.value)}
                              placeholder="0812..."
                              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-xs font-semibold text-slate-700">
                              Alamat
                            </label>
                            <input
                              type="text"
                              value={regAlamat}
                              onChange={(e) => setRegAlamat(e.target.value)}
                              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div>
                            <label className="mb-1 block text-xs font-semibold text-slate-700">
                              Username
                            </label>
                            <input
                              type="text"
                              required
                              value={regUsername}
                              onChange={(e) => setRegUsername(e.target.value)}
                              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-xs font-semibold text-slate-700">
                              Password
                            </label>
                            <input
                              type="password"
                              required
                              value={regPassword}
                              onChange={(e) => setRegPassword(e.target.value)}
                              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                            />
                          </div>
                        </div>

                        {loginError && (
                          <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                            {loginError}
                          </div>
                        )}

                        <div className="flex items-center gap-2.5 pt-1">
                          <button
                            type="button"
                            onClick={() => setMode('login')}
                            className="min-h-[44px] flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                          >
                            Kembali
                          </button>
                          <button
                            type="submit"
                            className="min-h-[44px] flex-1 rounded-xl bg-[#1E5B2A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#154620]"
                          >
                            Daftar
                          </button>
                        </div>
                      </form>
                    )}
                  </>
                )}
              </div>
            )}

            {/* Collapsible Spreadsheet Settings */}
            <div className="mt-5 border-t border-slate-100 pt-3.5">
              <button
                type="button"
                onClick={() => setShowSheetSettings((prev) => !prev)}
                className="flex w-full items-center justify-between text-xs font-medium text-slate-500 hover:text-slate-800"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="h-3 w-3 text-[#1E5B2A]" />
                  Pengaturan Buku Kas (Spreadsheet)
                </span>
                {showSheetSettings ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>

              {showSheetSettings && (
                <div className="mt-3 space-y-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3">
                  <label
                    htmlFor="sheet-url-input"
                    className="block text-[11px] font-semibold text-slate-600"
                  >
                    Tautan atau ID Google Spreadsheet
                  </label>
                  <input
                    id="sheet-url-input"
                    type="text"
                    value={spreadsheetInput}
                    onChange={(e) => onSpreadsheetInputChange(e.target.value)}
                    placeholder="https://docs.google.com/spreadsheets/d/..."
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-800"
                  />
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="truncate font-mono text-slate-400">
                      ID: {resolvedId}
                    </span>
                    <a
                      href={`https://docs.google.com/spreadsheets/d/${resolvedId}/edit`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex shrink-0 items-center gap-1 font-semibold text-[#1E5B2A] hover:underline"
                    >
                      <ExternalLink className="h-3 w-3" />
                      Buka Sheet
                    </a>
                  </div>
                </div>
              )}
            </div>
          </div>
        </main>
      </div>

      {/* Balanced Bottom Feature Highlights & Security Footer */}
      <footer className="mx-auto mt-6 w-full max-w-md px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:px-0">
        <div className="grid grid-cols-3 gap-2.5">
          <div className="flex flex-col items-center rounded-2xl border border-slate-200/80 bg-white/85 px-2 py-3 text-center">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EAF4EC] text-[#1E5B2A]">
              <FileSpreadsheet className="h-4 w-4" />
            </span>
            <p className="mt-1.5 text-[11px] font-semibold text-slate-800">Buku Kas Live</p>
            <p className="text-[10px] text-slate-500">Sinkron Sheets</p>
          </div>
          <div className="flex flex-col items-center rounded-2xl border border-slate-200/80 bg-white/85 px-2 py-3 text-center">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EAF4EC] text-[#1E5B2A]">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <p className="mt-1.5 text-[11px] font-semibold text-slate-800">Akses Peran</p>
            <p className="text-[10px] text-slate-500">Admin & Anggota</p>
          </div>
          <div className="flex flex-col items-center rounded-2xl border border-slate-200/80 bg-white/85 px-2 py-3 text-center">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EAF4EC] text-[#1E5B2A]">
              <MessageCircle className="h-4 w-4" />
            </span>
            <p className="mt-1.5 text-[11px] font-semibold text-slate-800">Info Grup WA</p>
            <p className="text-[10px] text-slate-500">Laporan & Gambar</p>
          </div>
        </div>

        <p className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
          <Lock className="h-3 w-3 text-[#1E5B2A]" />
          KSP SENTRA · Bersama Membangun Umat
        </p>
      </footer>
    </div>
  );
};
