'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import { useAcademicYear } from '@/components/AcademicYearContext';
import AcademicYearSelector from '@/components/AcademicYearSelector';
import { getDataLinksForYear } from '@/lib/dataLinks';
import { buildHrefWithAcademicYear, getAcademicYear } from '@/lib/academicYears';
import {
  Lock,
  User,
  KeyRound,
  ShieldCheck,
  ArrowRight,
  LogOut,
  AlertCircle,
  CheckCircle2,
  CalendarRange,
  Wallet,
} from 'lucide-react';

export default function LoginClient({ tahunAjaran, nextPath = '/' }) {
  const router = useRouter();
  const { isAdmin, login, logout } = useAuth();
  const { academicYearId, allYears } = useAcademicYear();
  const activeYearId = tahunAjaran || academicYearId;
  const academicYear = getAcademicYear(activeYearId);
  const withYear = (href) => buildHrefWithAcademicYear(href, activeYearId);
  const activeLinks = getDataLinksForYear(activeYearId);
  const redirectTarget = withYear(nextPath || '/');
  const isRedirectToKeuangan = String(nextPath || '').startsWith('/keuangan');

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsSubmitting(true);

    try {
      const res = await login(username, password);
      if (res && res.success) {
        setSuccess(true);
        router.refresh();
        setTimeout(() => {
          router.replace(redirectTarget);
        }, 500);
      } else {
        setError(res?.error || 'Username atau Password yang Anda masukkan salah.');
      }
    } catch (err) {
      setError(`Terjadi kesalahan: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto py-8 sm:py-12">
      {isAdmin ? (
        /* Status Saat Sudah Login */
        <div className="bg-white rounded-2xl p-6 sm:p-8 shadow-xs border border-[#DCE5E0] text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-[#E8F5F3] text-[#1D7A6F] flex items-center justify-center mx-auto border border-[#C8E3DC]">
            <ShieldCheck className="w-8 h-8" />
          </div>

          <div>
            <h1 className="text-xl sm:text-2xl font-bold font-serif text-[#26332E]">
              Anda Sedang Masuk sebagai Pengurus
            </h1>
            <p className="text-xs sm:text-sm text-[#5C6D66] mt-1">
              Akun pengurus aktif. Anda memiliki akses untuk mengelola data operasional.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[#FAF6EF] border border-[#ECD8A5] text-xs text-left text-[#26332E] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="font-bold text-[#1D7A6F] flex items-center gap-1.5">
                <CalendarRange className="w-3.5 h-3.5" />
                <span>Periode Tahun Ajaran Aktif</span>
              </p>
              <AcademicYearSelector variant="inline" />
            </div>
            <p className="text-[11px] text-[#5C6D66]">
              Sedang mengelola: <strong className="text-[#26332E]">{academicYear.fullLabel}</strong> ({academicYear.statusMeta.label})
            </p>
            <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-[#ECD8A5]/60 text-[11px]">
              {allYears.map((yr) => (
                <div
                  key={yr.id}
                  className={`px-2 py-1.5 rounded-lg border ${
                    yr.id === activeYearId
                      ? 'bg-white border-[#1D7A6F] text-[#1D7A6F] font-semibold'
                      : 'bg-white/60 border-[#DCE5E0] text-[#5C6D66]'
                  }`}
                >
                  <div>{yr.name}</div>
                  <div className="text-[10px] opacity-80">
                    {yr.isDefault ? 'Default • ' : ''}
                    {yr.statusMeta.label}
                  </div>
                </div>
              ))}
            </div>
            <div className="pt-1 border-t border-[#ECD8A5]/60 text-[11px] text-[#5C6D66] space-y-1">
              <p className="font-semibold text-[#26332E]">Status Sumber Data ({academicYear.name}):</p>
              <div className="flex flex-wrap gap-1.5">
                {[
                  ['WAKA I', activeLinks.waka1?.isConfigured],
                  ['WAKA II', activeLinks.waka2?.isConfigured],
                  ['Anggota Master', activeLinks.anggota?.isConfigured],
                  ['Bahsu', activeLinks.bahsu?.isConfigured],
                  ['Keuangan', activeLinks.keuangan?.isConfigured],
                  ['Kalender', activeLinks.kalender?.isConfigured],
                ].map(([label, ok]) => (
                  <span
                    key={label}
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                      ok
                        ? 'bg-[#E8F5F3] text-[#1D7A6F] border-[#C8E3DC]'
                        : 'bg-white text-[#8C6D23] border-[#E8D5A7]'
                    }`}
                  >
                    {label}: {ok ? 'Siap' : 'Kosong/Belum Diatur'}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#FAF6EF] border border-[#ECD8A5] text-xs text-left text-[#26332E] space-y-2">
            <p className="font-bold text-[#1D7A6F]">Hak Akses Administrator:</p>
            <ul className="list-disc list-inside space-y-1 text-[#5C6D66]">
              <li>Mengakses halaman Keuangan (RAB, LPJ, dan saldo kas)</li>
              <li>Membuka lembar kerja Google Sheets sesuai Tahun Ajaran terpilih</li>
              <li>Menambah &amp; menyunting agenda Bahtsul Masail terisolasi per periode</li>
              <li>Memeriksa diagnostik koneksi Multi Tahun Ajaran</li>
            </ul>
          </div>

          <div className="flex flex-col gap-2.5">
            <Link
              href={withYear('/keuangan')}
              className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-semibold text-white bg-[#1D7A6F] hover:bg-[#1A453B] transition-colors shadow-xs"
            >
              <Wallet className="w-4 h-4" />
              <span>Buka Halaman Keuangan</span>
              <ArrowRight className="w-4 h-4" />
            </Link>

            <Link
              href={withYear('/')}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl font-semibold text-[#1D7A6F] bg-[#E8F5F3] hover:bg-[#D6ECE8] border border-[#C8E3DC] transition-colors"
            >
              <span>Buka HOME</span>
              <ArrowRight className="w-4 h-4" />
            </Link>

            <button
              onClick={logout}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl font-semibold text-[#8A2F1B] bg-[#FAF0ED] hover:bg-[#F5E2DC] border border-[#F1D3CC] transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Keluar (Logout)</span>
            </button>
          </div>
        </div>
      ) : (
        /* Form Login */
        <div className="bg-white rounded-2xl p-8 shadow-xs border border-[#DCE5E0]">
          <div className="text-center mb-6">
            <div className="w-14 h-14 rounded-2xl bg-[#E8F5F3] text-[#1D7A6F] flex items-center justify-center mx-auto mb-3.5 border border-[#1D7A6F]/15">
              <Lock className="w-6 h-6" />
            </div>
            <h1 className="text-2xl font-bold font-serif text-[#1D7A6F]">
              Login Pengurus MMD
            </h1>
            <p className="text-xs sm:text-sm text-[#5C6D66] mt-1">
              Masuk untuk memunculkan tautan kelola Google Sheets dan integrasi sistem
            </p>
            <div className="mt-2.5 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border bg-[#FAF3E6] text-[#8C6D23] border-[#E8D5A7]">
              <CalendarRange className="w-3 h-3" />
              <span>Periode aktif: {academicYear.fullLabel}</span>
            </div>
          </div>

          {isRedirectToKeuangan && !success && (
            <div className="mb-4 p-3 rounded-xl bg-[#FAF3E6] border border-[#ECD8A5] text-[#8C6D23] text-xs flex items-start gap-2">
              <Lock className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                Halaman <strong>Keuangan</strong> khusus untuk Administrator. Setelah berhasil masuk, Anda akan langsung diarahkan kembali ke halaman Keuangan.
              </span>
            </div>
          )}

          {error && (
            <div className="mb-4 p-3.5 rounded-xl bg-[#FAF0ED] border border-[#F1D3CC] text-[#8A2F1B] text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="mb-4 p-3.5 rounded-xl bg-[#E8F5F3] border border-[#DCE5E0] text-[#1D7A6F] text-xs flex items-center gap-2 font-medium">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-[#1D7A6F]" />
              <span>
                {isRedirectToKeuangan
                  ? 'Login berhasil! Mengalihkan ke Halaman Keuangan...'
                  : 'Login berhasil! Mengalihkan ke menu utama...'}
              </span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#5C6D66] mb-1.5">
                Username
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[#5C6D66] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Masukkan username"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#DCE5E0] text-sm focus:outline-hidden focus:border-[#1D7A6F] focus:ring-2 focus:ring-[#1D7A6F]/20 text-[#26332E] bg-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#5C6D66] mb-1.5">
                Password
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-[#5C6D66] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#DCE5E0] text-sm focus:outline-hidden focus:border-[#1D7A6F] focus:ring-2 focus:ring-[#1D7A6F]/20 text-[#26332E] bg-white"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full mt-2 py-3 px-4 rounded-xl font-semibold text-white bg-[#1D7A6F] hover:bg-[#1A453B] disabled:opacity-60 disabled:cursor-not-allowed transition-colors shadow-xs cursor-pointer flex items-center justify-center gap-2"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{isSubmitting ? 'Memverifikasi...' : 'Masuk sebagai Pengurus'}</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
