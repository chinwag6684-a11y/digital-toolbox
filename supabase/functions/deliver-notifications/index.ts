import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

// Email provider config (Resend, SendGrid, atau SMTP)
// Untuk MVP: gunakan Resend API (gratis 3000 email/bulan)
const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
const EMAIL_FROM = Deno.env.get("EMAIL_FROM") || "DigitalBox <noreply@digitalbox.id>";

interface NotificationPayload {
  orderCode?: string;
  referenceCode?: string;
  kind?: string;
  amount?: number;
  validUntil?: string;
  reviewNote?: string;
  deliveryUrl?: string;
  slug?: string;
  category?: string;
  priceAmount?: number;
}

const EMAIL_TEMPLATES: Record<string, (payload: NotificationPayload) => { subject: string; html: string }> = {
  order_created: (p) => ({
    subject: `Pesanan Dibuat: ${p.orderCode}`,
    html: `
      <h2>Pesanan Berhasil Dibuat</h2>
      <p>Halo,</p>
      <p>Pesanan <strong>${p.orderCode}</strong> (${p.kind}) telah kami terima.</p>
      <p><strong>Total:</strong> Rp ${p.amount?.toLocaleString("id-ID") || "-"}</p>
      <p>Silakan lakukan pembayaran sesuai instruksi di halaman konfirmasi.</p>
      <p>Gunakan kode order <strong>${p.orderCode}</strong> untuk melacak status pesanan.</p>
      <hr>
      <p><small>DigitalBox - Semua Kebutuhan Usahamu, Lebih Mudah di Satu Tempat</small></p>
    `,
  }),
  proof_received: (p) => ({
    subject: `Bukti Pembayaran Diterima: ${p.orderCode}`,
    html: `
      <h2>Bukti Pembayaran Telah Kami Terima</h2>
      <p>Halo,</p>
      <p>Bukti pembayaran untuk order <strong>${p.orderCode}</strong> telah kami terima dan sedang ditinjau.</p>
      <p>Kami akan memproses verifikasi dalam 1x24 jam kerja.</p>
      <hr>
      <p><small>DigitalBox</small></p>
    `,
  }),
  payment_rejected: (p) => ({
    subject: `Pembayaran Ditolak: ${p.orderCode}`,
    html: `
      <h2>Pembayaran Ditolak</h2>
      <p>Halo,</p>
      <p>Bukti pembayaran untuk order <strong>${p.orderCode}</strong> ditolak dengan alasan:</p>
      <blockquote>${p.reviewNote || "-"}</blockquote>
      <p>Silakan upload bukti pembayaran yang benar melalui halaman pelacakan order.</p>
      <hr>
      <p><small>DigitalBox</small></p>
    `,
  }),
  delivery_link: (p) => ({
    subject: `Pesanan Selesai: ${p.orderCode} - Link Download`,
    html: `
      <h2>Pesanan Anda Selesai</h2>
      <p>Halo,</p>
      <p>Pesanan <strong>${p.orderCode}</strong> telah selesai dikerjakan.</p>
      ${p.deliveryUrl ? `<p><a href="${p.deliveryUrl}" style="background:#087F6A;color:white;padding:12px 24px;text-decoration:none;border-radius:4px;display:inline-block;">Unduh Hasil</a></p>` : ""}
      <p>Link berlaku 30 hari. Simpan file hasil Anda.</p>
      <hr>
      <p><small>DigitalBox</small></p>
    `,
  }),
  request_created: (p) => ({
    subject: `Request Layanan Diterima: ${p.referenceCode}`,
    html: `
      <h2>Request Layanan Diterima</h2>
      <p>Halo,</p>
      <p>Request Layanan <strong>${p.referenceCode}</strong> (${p.category}) telah kami terima.</p>
      <p>Tim kami akan meninjau kebutuhan Anda dan mengirim penawaran dalam 1x24 jam kerja.</p>
      <hr>
      <p><small>DigitalBox</small></p>
    `,
  }),
  quotation_sent: (p) => ({
    subject: `Penawaran untuk Request: ${p.referenceCode}`,
    html: `
      <h2>Penawaran Telah Dikirim</h2>
      <p>Halo,</p>
      <p>Penawaran untuk request <strong>${p.referenceCode}</strong> telah dikirim.</p>
      <p><strong>Harga:</strong> Rp ${p.priceAmount?.toLocaleString("id-ID") || "-"}</p>
      <p><strong>Estimasi:</strong> ${p.validUntil ? new Date(p.validUntil).toLocaleDateString("id-ID") : "-"}</p>
      <p>Silakan cek email/WhatsApp untuk detail penawaran dan setujui/tolak.</p>
      <hr>
      <p><small>DigitalBox</small></p>
    `,
  }),
  request_rejected: (p) => ({
    subject: `Request Layanan Ditolak: ${p.referenceCode}`,
    html: `
      <h2>Request Layanan Tidak Dapat Diproses</h2>
      <p>Halo,</p>
      <p>Request <strong>${p.referenceCode}</strong> tidak dapat kami proses saat ini.</p>
      <p>Silakan hubungi kami via WhatsApp untuk diskusi lebih lanjut.</p>
      <hr>
      <p><small>DigitalBox</small></p>
    `,
  }),
};

async function sendEmail(to: string, subject: string, html: string): Promise<boolean> {
  if (!RESEND_API_KEY) {
    console.warn("RESEND_API_KEY not configured, skipping email");
    return false;
  }

  try {
    const resp = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: EMAIL_FROM,
        to: [to],
        subject,
        html,
      }),
    });

    if (!resp.ok) {
      const err = await resp.text();
      console.error("Resend error:", err);
      return false;
    }

    return true;
  } catch (err) {
    console.error("Send email error:", err);
    return false;
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  // Bisa dipanggil via cron (POST tanpa body) atau manual
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { persistSession: false },
    });

    // Ambil notifikasi pending (max 50 per batch)
    const { data: notifications, error: fetchError } = await supabase
      .from("notification_outbox")
      .select("*")
      .eq("status", "pending")
      .lt("attempts", 3)
      .order("created_at", { ascending: true })
      .limit(50);

    if (fetchError) {
      console.error("Fetch notifications error:", fetchError);
      return new Response(JSON.stringify({ error: fetchError.message }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!notifications || notifications.length === 0) {
      return new Response(JSON.stringify({ processed: 0, message: "No pending notifications" }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let processed = 0;
    let failed = 0;

    for (const notif of notifications) {
      const template = EMAIL_TEMPLATES[notif.template as string];
      if (!template) {
        console.warn(`Unknown template: ${notif.template}`);
        // Mark as failed (template tidak dikenal tidak akan berhasil)
        await supabase
          .from("notification_outbox")
          .update({ status: "failed", last_error: `Unknown template: ${notif.template}`, attempts: notif.attempts + 1 })
          .eq("id", notif.id);
        failed++;
        continue;
      }

      const { subject, html } = template(notif.payload as NotificationPayload);
      const success = await sendEmail(notif.recipient, subject, html);

      if (success) {
        await supabase
          .from("notification_outbox")
          .update({ status: "sent", sent_at: new Date().toISOString() })
          .eq("id", notif.id);
        processed++;
      } else {
        await supabase
          .from("notification_outbox")
          .update({ status: "failed", last_error: "Email send failed", attempts: notif.attempts + 1 })
          .eq("id", notif.id);
        failed++;
      }
    }

    return new Response(JSON.stringify({ processed, failed }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("Deliver notifications error:", err);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});