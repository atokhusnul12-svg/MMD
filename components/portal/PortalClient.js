'use client';

import React from 'react';
import PortalHeader from './PortalHeader';
import PortalJamIstiwaCard from './PortalJamIstiwaCard';
import PortalWakaCards from './PortalWakaCards';

export default function PortalClient({ tahunAjaran }) {
  return (
    <div className="space-y-3.5 sm:space-y-4 relative">
      {/* 1. Header Identitas HOME MMD */}
      <PortalHeader tahunAjaran={tahunAjaran} />

      {/* 2. Kartu Jam Istiwa' (WIS) & Panel Jadwal Sholat Berdampingan */}
      <div data-gsap="reveal" data-gsap-delay="0.06">
        <PortalJamIstiwaCard />
      </div>

      {/* 3. Kartu Navigasi Utama WAKA, Keuangan & Kalender MMD */}
      <div>
        <PortalWakaCards tahunAjaran={tahunAjaran} />
      </div>
    </div>
  );
}
