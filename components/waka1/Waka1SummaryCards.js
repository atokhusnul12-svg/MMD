'use client';

import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Users, CheckCircle2, AlertTriangle, ShieldAlert } from 'lucide-react';
import CountUp from '@/components/motion/CountUp';

export default function Waka1SummaryCards({
  summary = {},
  statusFilter = 'ALL',
  onSelectStatusFilter,
}) {
  const shouldReduceMotion = useReducedMotion();
  const {
    totalSiswa = 0,
    totalBebasTakziran = 0,
    totalKenaTakziran = 0,
    totalPerhatianKhusus = 0,
    persenDisiplin = '0%',
  } = summary;

  // Nilai float persen disiplin (contoh: "77.8%" -> 77.8)
  const persenNum = parseFloat(String(persenDisiplin).replace('%', '')) || 0;
  const persenDecimals = String(persenDisiplin).includes('.') ? 1 : 0;

  const cards = [
    {
      id: 'ALL',
      title: 'Total Santri Terdata',
      numValue: totalSiswa,
      badge: 'Aktif MMD',
      badgeCls: 'bg-[#F4F8F5] text-[#5C6D66]',
      icon: Users,
      bgActive: 'border-[#0D1110] ring-2 ring-[#0D1110]/15',
      bgNormal: 'bg-white border-[#DCEBD8]',
      iconWrap: 'bg-[#8BE09E] text-[#145A32]',
    },
    {
      id: 'BEBAS',
      title: 'Bebas Takziran (Tertib)',
      numValue: totalBebasTakziran,
      badge: (
        <CountUp
          target={persenNum}
          decimals={persenDecimals}
          suffix="%"
          duration={900}
          threshold={0.5}
        />
      ),
      badgeCls: 'bg-[#E3F7EC] text-[#157A46]',
      icon: CheckCircle2,
      bgActive: 'border-[#157A46] ring-2 ring-[#157A46]/20',
      bgNormal: 'bg-white border-[#DCEBD8]',
      iconWrap: 'bg-[#8BE09E] text-[#145A32]',
    },
    {
      id: 'TAKZIR',
      title: 'Pernah Kena Takziran',
      numValue: totalKenaTakziran,
      badge: '1 Bulan+',
      badgeCls: 'bg-[#FDECEB] text-[#C0392B]',
      icon: AlertTriangle,
      bgActive: 'border-[#C0392B] ring-2 ring-[#C0392B]/20',
      bgNormal: 'bg-white border-[#DCEBD8]',
      iconWrap: 'bg-[#FDECEB] text-[#C0392B]',
    },
    {
      id: 'KHUSUS',
      title: 'Perhatian Khusus (≥3 Bln)',
      numValue: totalPerhatianKhusus,
      badge: 'Pembinaan',
      badgeCls: 'bg-[#FEF4D6] text-[#855D00]',
      icon: ShieldAlert,
      bgActive: 'border-[#855D00] ring-2 ring-[#F4C430]/35',
      bgNormal: 'bg-white border-[#DCEBD8]',
      iconWrap: 'bg-[#F9D45B] text-[#5C4300]',
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 no-print">
      {cards.map((c, idx) => {
        const IconComponent = c.icon;
        const isActive = statusFilter === c.id;

        return (
          <motion.div
            key={c.id}
            role="button"
            tabIndex={0}
            initial={shouldReduceMotion ? false : { opacity: 0.78, y: 10 }}
            animate={shouldReduceMotion ? undefined : { opacity: 1, y: 0 }}
            transition={{
              duration: 0.28,
              delay: idx * 0.04,
              ease: [0.2, 0, 0, 1],
            }}
            whileHover={
              shouldReduceMotion
                ? undefined
                : { y: -3, transition: { duration: 0.2, ease: 'easeOut' } }
            }
            whileTap={shouldReduceMotion ? undefined : { scale: 0.99 }}
            onClick={() => onSelectStatusFilter && onSelectStatusFilter(c.id)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                if (onSelectStatusFilter) onSelectStatusFilter(c.id);
              }
            }}
            className={`p-[22px] rounded-[22px] border transition-all duration-200 cursor-pointer bento-shadow hover:border-[#4FA8A1]/50 group select-none flex flex-col justify-between gap-3 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#157A46] ${
              c.bgNormal
            } ${isActive ? c.bgActive : ''}`}
            title={`Filter status: ${c.title}`}
            aria-label={`${c.title}: ${c.numValue}`}
          >
            <div className="flex items-start justify-between gap-2">
              <span className="text-[13px] font-semibold text-[#5C6D66] leading-snug">
                {c.title}
              </span>
              <div
                className={`w-10 h-10 rounded-[12px] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform duration-200 ${c.iconWrap}`}
              >
                <IconComponent className="w-[18px] h-[18px]" />
              </div>
            </div>
            <div className="flex items-center justify-between gap-2">
              <div className="text-[32px] sm:text-[34px] font-extrabold leading-none tracking-[-0.75px] text-[#0F1714] tabular-nums">
                <CountUp
                  target={c.numValue}
                  duration={800}
                  threshold={0.5}
                />
              </div>
              <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold tabular-nums shrink-0 ${c.badgeCls}`}>
                {c.badge}
              </span>
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}
