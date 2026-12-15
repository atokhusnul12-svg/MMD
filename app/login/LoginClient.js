'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { useAuth } from '@/lib/auth';
import { useAcademicYear } from '@/components/AcademicYearContext';
import AcademicYearSelector from '@/components/AcademicYearSelector';
import { getDataLinksForYear } from '@/lib/dataLinks';
import { buildHrefWithAcademicYear, getAcademicYear } from '@/lib/academicYears';
import {
  Lock,
  User,
  ShieldCheck,
  ArrowLeft,
  LogOut,
  AlertCircle,
  CheckCircle2,
  CalendarRange,
  Wallet,
  Database,
  Eye,
  EyeOff,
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
  const isRedirectToDatabaseSantri = String(nextPath || '').startsWith('/database-santri');

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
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
        }, 450);
      } else {
        setError(res?.error || 'Username atau Password yang Anda masukkan salah.');
      }
    } catch (err) {
      setError(`Terjadi kesalahan: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isAdmin) {
    return (
      <div className="max-w-xl mx-auto py-8 sm:py-12">
        <motion.div
          initial={{ opacity: 0.75, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="bg-white rounded-[24px] p-6 sm:p-8 bento-shadow border border-[#DCEBD8] text-center space-y-5"
        >
          <div className="w-16 h-16 rounded-full bg-[#E3F7EC] text-[#157A46] flex items-center justify-center mx-auto border border-[#8BE09E]/60">
            <ShieldCheck className="w-8 h-8" />
          </div>

          <div>
            <h1 className="font-serif text-xl sm:text-2xl font-bold text-[#0F1714]">
              Anda Sedang Masuk sebagai Pengurus
            </h1>
            <p className="text-xs sm:text-sm text-[#5C6D66] mt-1">
              Akun pengurus aktif. Anda memiliki akses penuh untuk mengelola data operasional MMD.
            </p>
          </div>

          <div className="p-4 rounded-[18px] bg-[#F4F8F5] border border-[#DCEBD8] text-xs text-left text-[#0F1714] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-bold text-[#157A46] flex items-center gap-1.5">
                <CalendarRange className="w-3.5 h-3.5" />
                <span>Periode Tahun Ajaran Aktif</span>
              </p>
              <AcademicYearSelector variant="inline" />
            </div>
            <p className="text-[11px] text-[#5C6D66]">
              Sedang mengelola: <strong className="text-[#0F1714]">{academicYear.fullLabel}</strong> ({academicYear.statusMeta.label})
            </p>
            <div className="grid grid-cols-2 gap-2 pt-1 border-t border-[#DCEBD8] text-[11px]">
              {allYears.map((yr) => (
                <div
                  key={yr.id}
                  className={`px-3 py-2 rounded-[14px] border ${
                    yr.id === activeYearId
                      ? 'bg-[#0D1110] border-[#0D1110] text-white font-semibold'
                      : 'bg-white border-[#DCEBD8] text-[#5C6D66]'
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
            <div className="pt-1 border-t border-[#DCEBD8] text-[11px] text-[#5C6D66] space-y-1.5">
              <p className="font-semibold text-[#0F1714]">Status Sumber Data ({academicYear.name}):</p>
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
                    className={`px-2.5 py-0.5 rounded-md text-[10px] font-semibold ${
                      ok
                        ? 'bg-[#E3F7EC] text-[#157A46]'
                        : 'bg-[#FEF4D6] text-[#7A5600]'
                    }`}
                  >
                    {label}: {ok ? 'Siap' : 'Kosong/Belum Diatur'}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <Link
                href={withYear('/database-santri')}
                prefetch={false}
                className="w-full flex items-center justify-center gap-2 min-h-[44px] py-2.5 px-4 rounded-full font-semibold text-white bg-[#0D1110] hover:bg-[#1E2624] transition-colors text-xs sm:text-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#157A46] focus-visible:ring-offset-2"
              >
                <Database className="w-4 h-4 text-[#79C2B9]" aria-hidden="true" />
                <span>Buka Database Santri</span>
              </Link>

              <Link
                href={withYear('/keuangan')}
                className="w-full flex items-center justify-center gap-2 min-h-[44px] py-2.5 px-4 rounded-full font-semibold text-white bg-[#0D1110] hover:bg-[#1E2624] transition-colors text-xs sm:text-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#157A46] focus-visible:ring-offset-2"
              >
                <Wallet className="w-4 h-4 text-[#D9BA7C]" aria-hidden="true" />
                <span>Buka Keuangan</span>
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <Link
                href={withYear('/')}
                className="flex items-center justify-center gap-2 min-h-[44px] py-2.5 px-4 rounded-full font-semibold text-[#0F1714] bg-[#F4F8F5] hover:bg-[#E3F7EC] hover:text-[#157A46] border border-[#D8E5DC] transition-colors text-xs sm:text-sm"
              >
                <span>Buka Beranda</span>
              </Link>

              <button
                type="button"
                onClick={logout}
                className="flex items-center justify-center gap-2 min-h-[44px] py-2.5 px-4 rounded-full font-semibold text-[#B42F22] bg-[#FDECEB] hover:bg-[#FBD6D4] transition-colors cursor-pointer text-xs sm:text-sm"
              >
                <LogOut className="w-4 h-4" />
                <span>Keluar (Logout)</span>
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center py-8 sm:py-14">
      <motion.section
        initial={{ opacity: 0.78, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.2, 0, 0, 1] }}
        className="w-full max-w-[880px] bg-white border border-[#DCEBD8] rounded-[26px] bento-shadow overflow-hidden grid grid-cols-1 md:grid-cols-2"
      >
        {/* Left Half: Deep Obsidian #0D1110 (1:1 Stitch Login) */}
        <div className="obsidian-card-surface text-white p-8 sm:p-10 flex flex-col justify-between gap-8 border-0">
          <div className="flex flex-col gap-6">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-[14px] bg-white/95 border border-[#252D2B] p-1.5 flex items-center justify-center shrink-0">
                <Image
                  src="/logo.png"
                  alt="Logo MIDA Sumbersari Kediri"
                  width={40}
                  height={40}
                  className="w-full h-full object-contain"
                />
              </div>
              <div>
                <span className="block text-[11px] font-bold text-[#D9BA7C]">
                  Portal Internal MMD
                </span>
                <span className="block text-xs text-[#A8B8B1]">
                  Madrasah Islamiyah Darussalamah
                </span>
              </div>
            </div>

            <div>
              <h1 className="font-serif text-2xl font-bold text-white leading-tight text-balance">
                Akses Pengurus &amp; Admin MMD
              </h1>
              <p className="text-[13px] text-[#A8B8B1] mt-3 leading-relaxed text-pretty">
                Masuk untuk mengelola input takziran WAKA I, presensi WAKA II, anggota Lajnah Bahtsul Masail, Database Santri, dan laporan keuangan RAB/LPJ.
              </p>
            </div>
          </div>

          <ul className="flex flex-col gap-3 pt-5 border-t border-[#252D2B] text-xs text-[#A8B8B1]">
            <li className="flex items-center gap-3">
              <span className="w-2 h-2 rounded-full bg-[#C6A66B] shrink-0" aria-hidden="true" />
              <span>Sinkronisasi langsung dengan Google Sheets &amp; Docs</span>
            </li>
            <li className="flex items-center gap-3">
              <span className="w-2 h-2 rounded-full bg-[#C6A66B] shrink-0" aria-hidden="true" />
              <span>Kontrol akses terverifikasi untuk pengurus harian</span>
            </li>
            <li className="flex items-center gap-3">
              <span className="w-2 h-2 rounded-full bg-[#C6A66B] shrink-0" aria-hidden="true" />
              <span>Isolasi data penuh untuk setiap periode Tahun Ajaran</span>
            </li>
          </ul>
        </div>

        {/* Right Half: Crisp Pure White Form */}
        <div className="bg-white text-[#0F1714] p-8 sm:p-10 flex flex-col justify-center gap-6">
          <div>
            <h2 className="text-2xl font-bold text-[#0F1714]">Masuk ke Akun Admin</h2>
            <p className="text-xs text-[#5C6D66] mt-1">
              Gunakan kredensial resmi pengurus MMD Darussalamah.
            </p>
          </div>

          {isRedirectToKeuangan && !success && (
            <div className="p-3.5 rounded-xl bg-[#FEF4D6] border border-[#C6A66B]/60 text-[#7A5600] text-xs flex items-start gap-2">
              <Lock className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                Halaman <strong>Keuangan</strong> khusus untuk Administrator. Setelah berhasil masuk, Anda akan langsung diarahkan kembali.
              </span>
            </div>
          )}

          {isRedirectToDatabaseSantri && !success && (
            <div className="p-3.5 rounded-xl bg-[#FEF4D6] border border-[#C6A66B]/60 text-[#7A5600] text-xs flex items-start gap-2">
              <Lock className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                Halaman <strong>Database Santri</strong> khusus untuk Administrator. Setelah berhasil masuk, Anda akan langsung diarahkan kembali.
              </span>
            </div>
          )}

          {error && (
            <div className="p-3.5 rounded-[16px] bg-[#FDECEB] text-[#C0392B] text-xs flex items-start gap-2 font-medium">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="p-3.5 rounded-[16px] bg-[#E3F7EC] text-[#157A46] text-xs flex items-center gap-2 font-semibold">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                {isRedirectToKeuangan
                  ? 'Login berhasil! Mengalihkan ke Halaman Keuangan...'
                  : isRedirectToDatabaseSantri
                    ? 'Login berhasil! Mengalihkan ke Database Santri...'
                    : 'Login berhasil! Mengalihkan ke Beranda...'}
              </span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="admin-username" className="text-xs font-semibold text-[#0F1714]">
                Username
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[#5C6D66] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="admin-username"
                  name="username"
                  type="text"
                  required
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Masukkan username admin"
                  className="w-full pl-11 pr-4 py-3 rounded-xl bg-[#F4F8F5] border border-[#D8E5DC] text-sm text-[#0F1714] placeholder:text-[#5C6D66] focus:outline-hidden focus:bg-white focus:ring-2 focus:ring-[#157A46]/25 focus:border-[#157A46] transition-colors"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="admin-password" className="text-xs font-semibold text-[#0F1714]">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#5C6D66] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="admin-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  className="w-full pl-11 pr-12 py-3 rounded-xl bg-[#F4F8F5] border border-[#D8E5DC] text-sm text-[#0F1714] placeholder:text-[#5C6D66] focus:outline-hidden focus:bg-white focus:ring-2 focus:ring-[#157A46]/25 focus:border-[#157A46] transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                  className="absolute right-1 top-1/2 -translate-y-1/2 w-11 h-11 rounded-lg text-[#5C6D66] hover:text-[#0F1714] hover:bg-[#D8E5DC]/50 flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#157A46]"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full mt-1 min-h-[46px] py-3 px-6 rounded-full finova-capsule-bg text-white text-sm font-bold hover:brightness-105 disabled:opacity-60 disabled:cursor-not-allowed transition-all cursor-pointer flex items-center justify-center gap-2 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#157A46] focus-visible:ring-offset-2"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{isSubmitting ? 'Memverifikasi...' : 'Masuk Sekarang'}</span>
            </button>
          </form>

          <div className="pt-4 border-t border-[#DCEBD8] flex items-center justify-between gap-2 text-xs">
            <Link
              href={withYear('/')}
              className="inline-flex items-center gap-1 font-semibold text-[#157A46] hover:underline"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Kembali ke Beranda</span>
            </Link>
            <span className="text-[#5C6D66] font-medium tabular-nums">
              TA {academicYear.name}
            </span>
          </div>
        </div>
      </motion.section>
    </div>
  );
}
