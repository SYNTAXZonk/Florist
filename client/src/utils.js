export function formatRupiah(value) {
  const n = Number(value || 0);
  return 'Rp ' + n.toLocaleString('id-ID');
}

export const DEFAULT_WA_ORDER_TEMPLATE = `Halo {brand}, saya ingin memesan:

*{product}*
Jumlah: {quantity}
Harga satuan: {price}
Total estimasi: {subtotal}
Link produk: {url}

Nama penerima: {recipient}
Alamat / area kirim: {address}
Tanggal kirim: {date}
Ucapan di kartu: {card}
Catatan: {notes}

Mohon konfirmasi ketersediaan dan total akhirnya. Terima kasih.`

export const DEFAULT_WA_INQUIRY_TEMPLATE = `Halo {brand}, saya ingin bertanya tentang *{product}*.
{url}

Apakah produk ini masih tersedia? Terima kasih.`

export const WA_PLACEHOLDERS = [
  { token: '{brand}', desc: 'Nama brand' },
  { token: '{product}', desc: 'Nama produk' },
  { token: '{category}', desc: 'Kategori produk' },
  { token: '{price}', desc: 'Harga satuan setelah diskon' },
  { token: '{quantity}', desc: 'Jumlah pesanan' },
  { token: '{subtotal}', desc: 'Total estimasi (harga × jumlah)' },
  { token: '{recipient}', desc: 'Nama penerima' },
  { token: '{address}', desc: 'Alamat / area kirim' },
  { token: '{date}', desc: 'Tanggal kirim (format Indonesia)' },
  { token: '{card}', desc: 'Ucapan di kartu' },
  { token: '{notes}', desc: 'Catatan tambahan' },
  { token: '{url}', desc: 'Tautan produk' },
]

// Isi placeholder pada template. Baris yang semua placeholder-nya kosong akan dihapus
// agar field opsional tidak meninggalkan baris kosong di pesan WhatsApp.
export function renderWaTemplate(template, vars = {}) {
  const tpl = String(template || '').trim()
  if (!tpl) return ''
  const out = []
  for (const line of tpl.split(/\r?\n/)) {
    const tokens = [...line.matchAll(/\{(\w+)\}/g)].map((m) => m[1])
    if (tokens.length) {
      const values = tokens.map((key) => String(vars[key] ?? '').trim())
      if (values.every((v) => !v)) continue
    }
    out.push(line.replace(/\{(\w+)\}/g, (_, key) => String(vars[key] ?? '').trim()))
  }
  return out.join('\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
}

export function waChatUrl(phone, text = '') {
  const p = String(phone || '').replace(/[^0-9]/g, '')
  return `https://wa.me/${p}?text=${encodeURIComponent(text)}`
}

export function waLink(phone, productName) {
  const text = productName
    ? `Halo, saya tertarik dengan produk "${productName}". Apakah masih tersedia?`
    : 'Halo, saya ingin bertanya tentang rangkaian bunga.';
  return waChatUrl(phone, text);
}

const NAMA_HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']
const NAMA_BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']

export function formatTanggalIndo(dateStr) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || ''))
  if (!m) return String(dateStr || '')
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  if (Number.isNaN(d.getTime())) return String(dateStr)
  return `${NAMA_HARI[d.getDay()]}, ${d.getDate()} ${NAMA_BULAN[d.getMonth()]} ${d.getFullYear()}`
}

export function todayIso() {
  const d = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

// Tolak skema berbahaya (javascript:, data:, vbscript:) pada atribut href/src.
export function safeHref(url) {
  const v = String(url ?? '').trim();
  if (!v) return undefined;
  if (/^https?:\/\//i.test(v)) return v;
  if (/^\/(?!\/)/.test(v)) return v;
  if (/^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/i.test(v)) return v;
  return undefined;
}

export function publicImageUrl(url) {
  const v = String(url ?? '').trim();
  if (/^https?:\/\//i.test(v)) return v;
  if (/^\/uploads\/[A-Za-z0-9._-]+$/.test(v)) return v;
  return '';
}

export const safeImageSrc = publicImageUrl;
