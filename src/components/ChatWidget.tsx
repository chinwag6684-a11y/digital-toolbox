import { useEffect, useRef, useState, type FormEvent } from 'react'
import { API_BASE } from '../lib/api/client'
import { whatsappLink } from '../lib/config'
import './ChatWidget.css'

interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

const QUICK_PROMPTS = [
  'Cara pesan produk?',
  'Metode pembayaran apa saja?',
  'Bagaimana melacak pesanan?',
]

const WELCOME_MESSAGE =
  'Halo! Saya asisten DigitalBox. Tanyakan produk, harga, cara pesan, atau pembayaran. Untuk hal yang butuh kepastian dari admin, saya arahkan ke WhatsApp.'

async function askAssistant(messages: ChatMessage[]): Promise<string> {
  const response = await fetch(`${API_BASE}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages: messages.slice(-8) }),
  })
  if (!response.ok) throw new Error('Chat belum dapat diproses.')
  const body = (await response.json()) as { data?: { reply?: string } }
  const reply = body.data?.reply?.trim()
  if (!reply) throw new Error('Balasan kosong.')
  return reply
}

/**
 * Widget chat publik: menjawab pertanyaan umum lewat Worker AI (fallback aturan
 * katalog bila AI belum aktif) dan menyediakan tombol eskalasi ke WhatsApp.
 * Widget tidak pernah mengubah status order/pembayaran.
 */
export function ChatWidget() {
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState<ChatMessage[]>([
    { role: 'assistant', content: WELCOME_MESSAGE },
  ])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return
    inputRef.current?.focus()
  }, [open])

  useEffect(() => {
    if (!open) return
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages, open, sending])

  async function sendMessage(text: string) {
    const trimmed = text.trim()
    if (!trimmed || sending) return
    setError(null)
    const nextMessages: ChatMessage[] = [...messages, { role: 'user', content: trimmed }]
    setMessages(nextMessages)
    setInput('')
    setSending(true)
    try {
      const reply = await askAssistant(nextMessages)
      setMessages((prev) => [...prev, { role: 'assistant', content: reply }])
    } catch {
      setError('Asisten sedang tidak dapat dihubungi. Silakan coba lagi atau lanjut ke WhatsApp.')
    } finally {
      setSending(false)
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    void sendMessage(input)
  }

  return (
    <div className="chat-widget">
      {open && (
        <section className="chat-panel" id="chat-panel" aria-label="Chat dengan asisten DigitalBox">
          <header className="chat-header">
            <div>
              <strong>Asisten DigitalBox</strong>
              <p className="chat-header-sub">Tanya produk &amp; cara pesan</p>
            </div>
            <button
              type="button"
              className="chat-close"
              onClick={() => setOpen(false)}
              aria-label="Tutup chat"
            >
              ×
            </button>
          </header>

          <div className="chat-messages" ref={listRef} aria-live="polite">
            {messages.map((message, index) => (
              <div
                key={index}
                className={`chat-bubble ${message.role === 'user' ? 'chat-bubble-user' : 'chat-bubble-assistant'}`}
              >
                {message.content}
              </div>
            ))}
            {sending && (
              <div className="chat-bubble chat-bubble-assistant chat-typing" role="status">
                Sedang mengetik…
              </div>
            )}
            {error && (
              <p className="chat-error" role="alert">{error}</p>
            )}
          </div>

          {messages.length <= 1 && (
            <div className="chat-quick" aria-label="Pertanyaan cepat">
              {QUICK_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  className="chat-quick-btn"
                  onClick={() => void sendMessage(prompt)}
                  disabled={sending}
                >
                  {prompt}
                </button>
              ))}
            </div>
          )}

          <form className="chat-form" onSubmit={handleSubmit}>
            <label className="sr-only" htmlFor="chat-input">Tulis pesan</label>
            <input
              id="chat-input"
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Tulis pertanyaan Anda…"
              maxLength={1000}
              autoComplete="off"
            />
            <button type="submit" className="btn-primary btn-sm" disabled={sending || !input.trim()}>
              Kirim
            </button>
          </form>

          <a
            className="chat-wa-link"
            href={whatsappLink('Halo DigitalBox, saya butuh bantuan dari admin.')}
            target="_blank"
            rel="noopener noreferrer"
          >
            💬 Lanjut chat dengan admin via WhatsApp
          </a>
        </section>
      )}

      <button
        type="button"
        className="chat-launcher"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-controls="chat-panel"
        aria-label={open ? 'Tutup chat asisten DigitalBox' : 'Buka chat asisten DigitalBox'}
      >
        <span aria-hidden="true">{open ? '×' : '💬'}</span>
        <span className="chat-launcher-label">{open ? 'Tutup' : 'Tanya Kami'}</span>
      </button>
    </div>
  )
}
