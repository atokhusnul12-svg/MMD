/**
 * ==============================================================================
 * SUPABASE CLOUD STORE — MUTASI ADMIN WAKA I & WAKA II (MULTI TAHUN AJARAN)
 * ==============================================================================
 * - Pembacaan publik (SELECT): menggunakan Supabase Publishable Key (RLS SELECT publik).
 * - Penulisan (INSERT / UPDATE / DELETE): HANYA di sisi server menggunakan akun
 *   Supabase Auth ber-app_metadata.role = 'mmd_admin' (kredensial server-only).
 * - Tidak pernah mengekspos service_role key atau password ke browser.
 * ==============================================================================
 */

const DEFAULT_SUPABASE_URL = 'https://igwuubbhoeysxjxavtaw.supabase.co';
const DEFAULT_SUPABASE_PUBLISHABLE_KEY =
  'sb_publishable_fRpkv_7urDSuDi41IrYElw_TzW1bFYt';

function getSupabaseConfig() {
  const url = (
    process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    DEFAULT_SUPABASE_URL
  )
    .trim()
    .replace(/\/$/, '');

  const publishableKey = (
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    DEFAULT_SUPABASE_PUBLISHABLE_KEY
  ).trim();

  return { url, publishableKey };
}

// Cache in-memory JWT singkat khusus server untuk akun mmd_admin
let cachedAdminToken = null;
let cachedAdminTokenExp = 0;

async function getAdminJwt(forceRefresh = false) {
  const nowSec = Math.floor(Date.now() / 1000);
  if (!forceRefresh && cachedAdminToken && cachedAdminTokenExp - 60 > nowSec) {
    return cachedAdminToken;
  }

  const email = (process.env.SUPABASE_ADMIN_EMAIL || '').trim();
  const password = (process.env.SUPABASE_ADMIN_PASSWORD || '').trim();

  if (!email || !password) {
    throw new Error(
      'Konfigurasi server SUPABASE_ADMIN_EMAIL / SUPABASE_ADMIN_PASSWORD belum diatur.'
    );
  }

  const { url, publishableKey } = getSupabaseConfig();
  const res = await fetch(`${url}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: publishableKey,
    },
    body: JSON.stringify({ email, password }),
    cache: 'no-store',
    signal: AbortSignal.timeout(12000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Autentikasi database server gagal (${res.status}): ${errText.slice(0, 160)}`);
  }

  const json = await res.json();
  if (!json?.access_token) {
    throw new Error('Token akses database server tidak tersedia.');
  }

  cachedAdminToken = json.access_token;
  cachedAdminTokenExp = json.expires_at || nowSec + (json.expires_in || 3000);
  return cachedAdminToken;
}

async function supabasePublicSelect(table, queryString, options = {}) {
  const { url, publishableKey } = getSupabaseConfig();
  const fetchOptions = {
    method: 'GET',
    headers: {
      apikey: publishableKey,
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(10000),
  };

  if (typeof options.revalidate === 'number' && options.revalidate > 0) {
    fetchOptions.next = { revalidate: options.revalidate, tags: ['waka-mutations'] };
  } else {
    fetchOptions.cache = 'no-store';
  }

  const res = await fetch(`${url}/rest/v1/${table}?${queryString}`, fetchOptions);

  if (!res.ok) {
    const msg = await res.text().catch(() => '');
    throw new Error(`Supabase GET ${table} gagal (${res.status}): ${msg.slice(0, 160)}`);
  }

  return res.json();
}

async function supabaseAdminRequest(pathWithQuery, { method = 'POST', body, prefer } = {}, retry = true) {
  const { url, publishableKey } = getSupabaseConfig();
  const token = await getAdminJwt(false);

  const headers = {
    apikey: publishableKey,
    Authorization: `Bearer ${token}`,
    Accept: 'application/json',
  };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (prefer) {
    headers.Prefer = prefer;
  }

  const res = await fetch(`${url}/rest/v1/${pathWithQuery}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
  });

  if ((res.status === 401 || res.status === 403) && retry) {
    await getAdminJwt(true);
    return supabaseAdminRequest(pathWithQuery, { method, body, prefer }, false);
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Penyimpanan database gagal (${res.status}): ${errText.slice(0, 200)}`);
  }

  if (res.status === 204) return null;
  const txt = await res.text();
  if (!txt) return null;
  try {
    return JSON.parse(txt);
  } catch {
    return txt;
  }
}

export function makeWaka2StudentKey(nama) {
  return String(nama || '')
    .toLowerCase()
    .replace(/['’`.]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function slugifyMonthId(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/['’`.]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

export function makeAnggotaLbmKey(memberId, nama) {
  const cleanId = String(memberId || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-');
  if (cleanId) return cleanId;
  const cleanName = String(nama || '')
    .toLowerCase()
    .replace(/['’`.]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return cleanName ? `name:${cleanName}` : '';
}

// ==============================================================================
// READ OVERLAYS (DIGUNAKAN OLEH SERVER PAGE & CLIENT REFRESH)
// ==============================================================================

export async function fetchWaka1Mutations(tahunAjaran, options = {}) {
  const year = encodeURIComponent(tahunAjaran);
  try {
    const [studentChanges, customMonths, takziranOverrides] = await Promise.all([
      supabasePublicSelect(
        'waka1_student_changes',
        `tahun_ajaran=eq.${year}&select=student_key,change_type,tingkat,kelas,nama,domisili,updated_at&order=id.asc`,
        options
      ),
      supabasePublicSelect(
        'waka1_custom_months',
        `tahun_ajaran=eq.${year}&select=month_id,month_name,short_name,sort_order&order=sort_order.asc,id.asc`,
        options
      ),
      supabasePublicSelect(
        'waka1_takziran_overrides',
        `tahun_ajaran=eq.${year}&select=student_key,month_id,is_takzir,abstain,kehadiran,hari,updated_at`,
        options
      ),
    ]);

    return {
      studentChanges: Array.isArray(studentChanges) ? studentChanges : [],
      customMonths: Array.isArray(customMonths) ? customMonths : [],
      takziranOverrides: Array.isArray(takziranOverrides) ? takziranOverrides : [],
    };
  } catch (err) {
    console.warn('[supabaseWaka] fetchWaka1Mutations fallback kosong:', err?.message);
    return { studentChanges: [], customMonths: [], takziranOverrides: [] };
  }
}

export async function fetchWaka2Mutations(tahunAjaran, programId, options = {}) {
  const year = encodeURIComponent(tahunAjaran);
  const prog = encodeURIComponent(programId);
  try {
    const [studentChanges, customMonths, presensiOverrides] = await Promise.all([
      supabasePublicSelect(
        'waka2_student_changes',
        `tahun_ajaran=eq.${year}&program_id=eq.${prog}&select=student_key,change_type,nama,kelas,domisili,updated_at&order=id.asc`,
        options
      ),
      supabasePublicSelect(
        'waka2_custom_months',
        `tahun_ajaran=eq.${year}&program_id=eq.${prog}&select=month_id,month_name,pertemuan_count,sort_order&order=sort_order.asc,id.asc`,
        options
      ),
      supabasePublicSelect(
        'waka2_presensi_overrides',
        `tahun_ajaran=eq.${year}&program_id=eq.${prog}&select=student_key,month_id,month_name,u1,u2,u3,u4,pertemuan_count,updated_at`,
        options
      ),
    ]);

    return {
      studentChanges: Array.isArray(studentChanges) ? studentChanges : [],
      customMonths: Array.isArray(customMonths) ? customMonths : [],
      presensiOverrides: Array.isArray(presensiOverrides) ? presensiOverrides : [],
    };
  } catch (err) {
    console.warn('[supabaseWaka] fetchWaka2Mutations fallback kosong:', err?.message);
    return { studentChanges: [], customMonths: [], presensiOverrides: [] };
  }
}

// ==============================================================================
// ADMIN WRITE OPERATIONS (HANYA DIPANGGIL DARI API ROUTE SETELAH GUARD ADMIN)
// ==============================================================================

export async function upsertWaka1StudentChange(record) {
  return supabaseAdminRequest(
    'waka1_student_changes?on_conflict=tahun_ajaran,student_key',
    {
      method: 'POST',
      body: [record],
      prefer: 'resolution=merge-duplicates,return=representation',
    }
  );
}

export async function upsertWaka1CustomMonth(record) {
  return supabaseAdminRequest(
    'waka1_custom_months?on_conflict=tahun_ajaran,month_id',
    {
      method: 'POST',
      body: [record],
      prefer: 'resolution=merge-duplicates,return=representation',
    }
  );
}

export async function upsertWaka1TakziranOverrides(records) {
  if (!Array.isArray(records) || records.length === 0) return [];
  return supabaseAdminRequest(
    'waka1_takziran_overrides?on_conflict=tahun_ajaran,student_key,month_id',
    {
      method: 'POST',
      body: records,
      prefer: 'resolution=merge-duplicates,return=representation',
    }
  );
}

export async function upsertWaka2StudentChange(record) {
  return supabaseAdminRequest(
    'waka2_student_changes?on_conflict=tahun_ajaran,program_id,student_key',
    {
      method: 'POST',
      body: [record],
      prefer: 'resolution=merge-duplicates,return=representation',
    }
  );
}

export async function upsertWaka2CustomMonth(record) {
  return supabaseAdminRequest(
    'waka2_custom_months?on_conflict=tahun_ajaran,program_id,month_id',
    {
      method: 'POST',
      body: [record],
      prefer: 'resolution=merge-duplicates,return=representation',
    }
  );
}

export async function fetchAnggotaLbmChanges(options = {}) {
  try {
    const rows = await supabasePublicSelect(
      'anggota_lbm_changes',
      'select=member_key,member_id,change_type,nama,kelas,domisili,perkembangan,ttl,alamat,ayah_ibu,jabatan,updated_at&order=id.asc',
      options
    );
    return Array.isArray(rows) ? rows : [];
  } catch (err) {
    console.warn('[supabaseWaka] fetchAnggotaLbmChanges fallback kosong:', err?.message);
    return [];
  }
}

export async function upsertAnggotaLbmChange(record) {
  return supabaseAdminRequest(
    'anggota_lbm_changes?on_conflict=member_key',
    {
      method: 'POST',
      body: [record],
      prefer: 'resolution=merge-duplicates,return=representation',
    }
  );
}

export async function upsertWaka2PresensiOverrides(records) {
  if (!Array.isArray(records) || records.length === 0) return [];
  return supabaseAdminRequest(
    'waka2_presensi_overrides?on_conflict=tahun_ajaran,program_id,student_key,month_id',
    {
      method: 'POST',
      body: records,
      prefer: 'resolution=merge-duplicates,return=representation',
    }
  );
}
