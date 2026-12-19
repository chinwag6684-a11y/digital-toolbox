import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

interface CreateRequestRequest {
  categorySlug: string;
  contactName: string;
  businessName?: string;
  email: string;
  phone: string;
  consentCommunication: boolean;
  summary: string;
  intakeData: Record<string, unknown>;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const body: CreateRequestRequest = await req.json();

    const validCategories = [
      "ebook", "undangan-desain", "website", "aplikasi", "ai-applications",
      "prompt-ai-tools", "konten-medsos", "presentasi-slide", "dokumen-legalitas",
      "identitas-mockup", "ai-automation", "analisis-strategi",
      "google-bisnis-maps", "umkm-support"
    ];

    if (!validCategories.includes(body.categorySlug)) {
      return new Response(JSON.stringify({ error: "Invalid category" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!body.contactName?.trim()) {
      return new Response(JSON.stringify({ error: "Contact name required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!body.email?.trim()) {
      return new Response(JSON.stringify({ error: "Email required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!body.phone?.trim()) {
      return new Response(JSON.stringify({ error: "Phone required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!body.consentCommunication) {
      return new Response(JSON.stringify({ error: "Consent required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!body.summary?.trim()) {
      return new Response(JSON.stringify({ error: "Summary required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { persistSession: false },
    });

    const { data, error } = await supabase.rpc("create_service_request", {
      p_category_slug: body.categorySlug,
      p_contact_name: body.contactName.trim(),
      p_business_name: body.businessName?.trim() || null,
      p_email: body.email.trim().toLowerCase(),
      p_phone: body.phone.trim(),
      p_consent_communication: body.consentCommunication,
      p_summary: body.summary.trim(),
      p_intake_data: body.intakeData,
    });

    if (error) {
      console.error("RPC error:", error);
      return new Response(JSON.stringify({ error: error.message }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const result = data as { request: Record<string, unknown> };
    const request = result.request;

    return new Response(JSON.stringify({
      referenceCode: request.reference_code,
      status: request.status,
      message: "Request Layanan diterima. Tim kami akan meninjau dan mengirim penawaran via email/WhatsApp."
    }), {
      status: 201,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("Create request error:", err);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});