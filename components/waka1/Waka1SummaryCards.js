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
      bgNormal: 'bg-white border-[#D8E5DC]',
      iconWrap: 'bg-[#D8ECEA] text-[#17514C]',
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
          duration={550}
          threshold={0.5}
        />
      ),
      badgeCls: 'bg-[#E3F7EC] text-[#157A46]',
      icon: CheckCircle2,
      bgActive: 'border-[#157A46] ring-2 ring-[#157A46]/20',
      bgNormal: 'bg-white border-[#D8E5DC]',
      iconWrap: 'bg-[#DCEFE4] text-[#115E37]',
    },
    {
      id: 'TAKZIR',
      title: 'Pernah Kena Takziran',
      numValue: totalKenaTakziran,
      badge: '1 Bulan+',
      badgeCls: 'bg-[#FDECEB] text-[#B42F22]',
      icon: AlertTriangle,
      bgActive: 'border-[#B42F22] ring-2 ring-[#B42F22]/20',
      bgNormal: 'bg-white border-[#D8E5DC]',
      iconWrap: 'bg-[#FDECEB] text-[#B42F22]',
    },
    {
      id: 'KHUSUS',
      title: 'Perhatian Khusus (≥3 Bln)',
      numValue: totalPerhatianKhusus,
      badge: 'Pembinaan',
      badgeCls: 'bg-[#FEF4D6] text-[#7A5600]',
      icon: ShieldAlert,
      bgActive: 'border-[#7A5600] ring-2 ring-[#C6A66B]/40',
      bgNormal: 'bg-white border-[#D8E5DC]',
      iconWrap: 'bg-[#F7ECCE] text-[#6E4D00]',
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 no-print">
      {cards.map((c) => {
        const IconComponent = c.icon;
        const isActive = statusFilter === c.id;

        return (
          <motion.button
            key={c.id}
            type="button"
            aria-pressed={isActive}
            whileTap={shouldReduceMotion ? undefined : { scale: 0.99 }}
            onClick={() => onSelectStatusFilter && onSelectStatusFilter(c.id)}
            className={`w-full text-left p-[22px] rounded-[22px] border transition-colors duration-150 cursor-pointer bento-shadow hover:border-[#246D67]/60 group select-none flex flex-col justify-between gap-3 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#157A46] ${
              c.bgNormal
            } ${isActive ? c.bgActive : ''}`}
            title={`Filter status: ${c.title}`}
            aria-label={`${c.title}: ${c.numValue}`}
          >
            <div className="flex items-start justify-between gap-2 w-full">
              <span className="text-[13px] font-semibold text-[#5C6D66] leading-snug">
                {c.title}
              </span>
              <span
                className={`w-10 h-10 rounded-[12px] flex items-center justify-center shrink-0 ${c.iconWrap}`}
              >
                <IconComponent className="w-[18px] h-[18px]" aria-hidden="true" />
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 w-full">
              <span className="text-[32px] sm:text-[34px] font-extrabold leading-none tracking-[-0.75px] text-[#0F1714] tabular-nums">
                <CountUp
                  target={c.numValue}
                  duration={500}
                  threshold={0.5}
                />
              </span>
              <span className={`px-2.5 py-1 rounded-lg text-[11px] font-bold tabular-nums shrink-0 ${c.badgeCls}`}>
                {c.badge}
              </span>
            </div>
          </motion.button>
        );
      })}
    </div>
  );
}
