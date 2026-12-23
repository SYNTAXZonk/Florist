import { useState } from 'react'
import { MessageCircle } from 'lucide-react'
import {
  formatRupiah, waChatUrl, renderWaTemplate, formatTanggalIndo, todayIso,
  DEFAULT_WA_ORDER_TEMPLATE, DEFAULT_WA_INQUIRY_TEMPLATE,
} from '../utils.js'
import { siteBase, DEFAULT_BRAND } from '../seo.js'

function openInNewTab(url) {
  const a = document.createElement('a')
  a.href = url
  a.target = '_blank'
  a.rel = 'noopener noreferrer'
  document.body.appendChild(a)
  a.click()
  a.remove()
}

export default function WhatsAppOrderForm({ product, settings }) {
  const [quantity, setQuantity] = useState(1)
  const [recipient, setRecipient] = useState('')
  const [address, setAddress] = useState('')
  const [deliveryDate, setDeliveryDate] = useState('')
  const [cardMessage, setCardMessage] = useState('')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState('')
  const [minDate] = useState(() => todayIso())

  const brand = settings?.brandName || DEFAULT_BRAND
  const hasDiscount = product.discountPrice && product.discountPrice < product.price
  const unitPrice = hasDiscount ? product.discountPrice : product.price
  const qty = Math.min(99, Math.max(1, Math.trunc(Number(quantity) || 1)))
  const subtotal = unitPrice * qty

  const vars = {
    brand,
    product: product.name,
    category: product.category?.name || '',
    price: formatRupiah(unitPrice),
    quantity: String(qty),
    subtotal: formatRupiah(subtotal),
    recipient: recipient.trim(),
    address: address.trim(),
    date: formatTanggalIndo(deliveryDate),
    card: cardMessage.trim(),
    notes: notes.trim(),
    url: `${siteBase(settings)}/produk/${product.slug}`,
  }

  const orderTemplate = String(settings?.waOrderTemplate || '').trim() || DEFAULT_WA_ORDER_TEMPLATE
  const inquiryTemplate = String(settings?.waInquiryTemplate || '').trim() || DEFAULT_WA_INQUIRY_TEMPLATE
  const orderMessage = renderWaTemplate(orderTemplate, vars)
  const inquiryMessage = renderWaTemplate(inquiryTemplate, vars)
  const orderUrl = waChatUrl(settings?.whatsapp, orderMessage)
  const inquiryUrl = waChatUrl(settings?.whatsapp, inquiryMessage)

  function changeQty(delta) {
    setQuantity(Math.min(99, Math.max(1, qty + delta)))
    setError('')
  }

  function onQtyInput(value) {
    if (value === '') { setQuantity(''); return }
    const n = Math.trunc(Number(value))
    if (Number.isNaN(n)) return
    setQuantity(Math.min(99, Math.max(1, n)))
    setError('')
  }

  function handleSubmit(e) {
    e.preventDefault()
    const n = Number(quantity)
    if (!Number.isInteger(n) || n < 1 || n > 99) {
      setError('Jumlah pesanan harus berupa angka 1 sampai 99.')
      return
    }
    if (deliveryDate && deliveryDate < minDate) {
      setError('Tanggal kirim tidak boleh sebelum hari ini.')
      return
    }
    if (!String(settings?.whatsapp || '').replace(/[^0-9]/g, '')) {
      setError('Nomor WhatsApp toko belum diatur. Silakan hubungi kami melalui halaman Kontak.')
      return
    }
    setError('')
    openInNewTab(orderUrl)
  }

  return (
    <form className="wa-order-card" onSubmit={handleSubmit} aria-labelledby="wa-order-title" noValidate>
      <div className="wa-order-head">
        <div>
          <p className="wa-order-kicker">Pesan cepat</p>
          <h2 id="wa-order-title" className="wa-order-title">Isi detail pesanan</h2>
        </div>
        <span className="wa-order-badge">Order via WhatsApp</span>
      </div>
      <p className="wa-order-intro">Lengkapi detail di bawah, lalu lanjut ke WhatsApp. Kami konfirmasi ketersediaan dan total akhir.</p>

      {error && <div className="form-error wa-order-error" role="alert">{error}</div>}

      <div className="wa-order-grid">
        <div className="field wa-qty-field">
          <label htmlFor="wa-qty">Jumlah</label>
          <div className="wa-qty-stepper">
            <button type="button" onClick={() => changeQty(-1)} disabled={qty <= 1} aria-label="Kurangi jumlah">−</button>
            <input
              id="wa-qty"
              type="number"
              inputMode="numeric"
              min="1"
              max="99"
              step="1"
              value={quantity}
              onChange={(e) => onQtyInput(e.target.value)}
              aria-describedby="wa-qty-hint"
            />
            <button type="button" onClick={() => changeQty(1)} disabled={qty >= 99} aria-label="Tambah jumlah">+</button>
          </div>
          <p className="field-hint" id="wa-qty-hint">Maksimal 99 rangkaian.</p>
        </div>

        <div className="field">
          <label htmlFor="wa-date">Tanggal kirim <span className="wa-optional">(opsional)</span></label>
          <input
            id="wa-date"
            type="date"
            min={minDate}
            value={deliveryDate}
            onChange={(e) => { setDeliveryDate(e.target.value); setError('') }}
          />
        </div>

        <div className="field">
          <label htmlFor="wa-recipient">Nama penerima <span className="wa-optional">(opsional)</span></label>
          <input
            id="wa-recipient"
            value={recipient}
            onChange={(e) => setRecipient(e.target.value)}
            maxLength={120}
            placeholder="Contoh: Ibu Sari"
          />
        </div>

        <div className="field">
          <label htmlFor="wa-address">Alamat / area kirim <span className="wa-optional">(opsional)</span></label>
          <input
            id="wa-address"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            maxLength={300}
            placeholder="Contoh: Kemang, Jakarta Selatan"
          />
        </div>

        <div className="field wa-field-full">
          <label htmlFor="wa-card">Ucapan di kartu <span className="wa-optional">(opsional)</span></label>
          <input
            id="wa-card"
            value={cardMessage}
            onChange={(e) => setCardMessage(e.target.value)}
            maxLength={250}
            placeholder="Contoh: Selamat atas pembukaan toko baru"
          />
        </div>

        <div className="field wa-field-full">
          <label htmlFor="wa-notes">Catatan <span className="wa-optional">(opsional)</span></label>
          <textarea
            id="wa-notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={300}
            placeholder="Contoh: Kirim pagi hari, warna dominan putih"
          />
        </div>
      </div>

      <div className="wa-order-total">
        <div>
          <span>Total estimasi</span>
          {qty > 1 && <small>{qty} × {formatRupiah(unitPrice)}</small>}
        </div>
        <strong>{formatRupiah(subtotal)}</strong>
      </div>

      <button type="submit" className="btn btn-wa product-wa-btn">
        <MessageCircle size={18} /> Kirim pesanan via WhatsApp
      </button>

      <div className="wa-order-alt">
        <span>Masih ragu?</span>
        <a href={inquiryUrl} target="_blank" rel="noreferrer" className="wa-inquiry-link">
          Tanya stok dulu via WhatsApp
        </a>
      </div>

      <details className="wa-preview">
        <summary>Lihat pratinjau pesan WhatsApp</summary>
        <div className="wa-preview-body">{orderMessage}</div>
      </details>

      <p className="product-wa-note">Pembayaran dan total akhir dikonfirmasi admin melalui WhatsApp. Tidak ada pembayaran di situs ini.</p>
    </form>
  )
}
