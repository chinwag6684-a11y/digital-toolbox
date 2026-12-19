import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { fetchPublicInvitation } from '../lib/orders/invitationApi'
import { EVENT_TYPE_LABELS, type PublicInvitationContent } from '../lib/orders/invitations'
import './PublicInvitation.css'

type LoadState =
  | { key: string; status: 'found'; content: PublicInvitationContent }
  | { key: string; status: 'notfound' }
  | { key: string; status: 'error'; message: string }

export function PublicInvitation() {
  const { slug } = useParams<{ slug: string }>()
  const [state, setState] = useState<LoadState | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const loadKey = `${slug ?? ''}#${reloadKey}`
  // Hasil hanya dipakai bila berasal dari slug + percobaan muat yang sama;
  // selain itu halaman dianggap sedang memuat.
  const current = state?.key === loadKey ? state : null
  const loading = !current
  const content = current?.status === 'found' ? current.content : null
  const notFound = current?.status === 'notfound'
  const failure = current?.status === 'error' ? current.message : null

  useEffect(() => {
    let cancelled = false
    fetchPublicInvitation(slug ?? '')
      .then((data) => {
        if (!cancelled) setState({ key: loadKey, status: 'found', content: data })
      })
      .catch((error) => {
        if (cancelled) return
        if (error instanceof Error && /tidak ditemukan/i.test(error.message)) {
          setState({ key: loadKey, status: 'notfound' })
        } else {
          setState({
            key: loadKey,
            status: 'error',
            message: error instanceof Error ? error.message : 'Undangan belum dapat dimuat.',
          })
        }
      })
    return () => {
      cancelled = true
    }
  }, [slug, loadKey])

  if (loading) {
    return (
      <main className="public-invitation" role="status">
        <p>Memuat undangan…</p>
      </main>
    )
  }

  if (notFound) {
    return (
      <main className="public-invitation" role="main">
        <span className="public-invitation-icon" aria-hidden="true">💌</span>
        <h1>Undangan Tidak Ditemukan</h1>
        <p>Tautan ini tidak tersedia atau undangan belum diterbitkan.</p>
        <Link to="/" className="btn-primary">Ke Beranda</Link>
      </main>
    )
  }

  if (failure || !content) {
    return (
      <main className="public-invitation" role="alert">
        <h1>Undangan Belum Dapat Dimuat</h1>
        <p>{failure ?? 'Terjadi kesalahan.'}</p>
        <button type="button" className="btn-primary" onClick={() => setReloadKey((key) => key + 1)}>
          Coba Lagi
        </button>
      </main>
    )
  }

  return (
    <main className="public-invitation" aria-labelledby="public-invitation-title">
      <p className="public-invitation-eyebrow">{EVENT_TYPE_LABELS[content.eventType]}</p>
      <h1 id="public-invitation-title">{content.listedName}</h1>
      <p className="public-invitation-date">
        {content.eventDateText}
        {content.eventTimeText ? ` · ${content.eventTimeText}` : ''}
      </p>
      <p className="public-invitation-location">{content.locationText}</p>
      {content.mapsUrl && (
        <p>
          <a href={content.mapsUrl} target="_blank" rel="noreferrer" className="btn-outline">
            Buka Peta Lokasi
          </a>
        </p>
      )}
      {content.invitationText && (
        <section className="public-invitation-section" aria-label="Teks undangan">
          <h2>Undangan</h2>
          <p>{content.invitationText}</p>
        </section>
      )}
      {content.additionalInfo && (
        <section className="public-invitation-section" aria-label="Informasi tambahan">
          <h2>Informasi Tambahan</h2>
          <p>{content.additionalInfo}</p>
        </section>
      )}
      {content.rsvpContact && (
        <section className="public-invitation-section" aria-label="Kontak RSVP">
          <h2>RSVP</h2>
          <p>Konfirmasi kehadiran: {content.rsvpContact}</p>
        </section>
      )}
      <p className="public-invitation-footer">
        Dibuat dengan DigitalBox. Kehadiran Anda adalah kehormatan bagi kami.
      </p>
    </main>
  )
}
