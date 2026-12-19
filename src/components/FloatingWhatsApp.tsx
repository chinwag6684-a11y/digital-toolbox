import './FloatingWhatsApp.css'

interface FloatingWhatsAppProps {
  phoneNumber?: string
  message?: string
}

export function FloatingWhatsApp({
  phoneNumber = '6281234567890',
  message = 'Halo DigitalBox, saya ingin konsultasi tentang layanan Anda.',
}: FloatingWhatsAppProps) {
  const waUrl = `https://wa.me/${phoneNumber}?text=${encodeURIComponent(message)}`

  return (
    <a
      href={waUrl}
      className="floating-whatsapp"
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat WhatsApp DigitalBox"
    >
      <span className="whatsapp-icon" aria-hidden="true">💬</span>
      <span className="whatsapp-label">Chat Kami</span>
    </a>
  )
}
