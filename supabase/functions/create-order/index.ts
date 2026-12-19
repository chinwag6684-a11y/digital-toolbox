import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, idempotency-key",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

interface CreateOrderRequest {
  productId: string;
  planId: string;
  orderKind: string;
  paymentMethod: "dana" | "ovo" | "qris";
  customerName: string;
  customerEmail?: string;
  customerWhatsApp: string;
  intakeData: Record<string, unknown>;
  estimate?: Record<string, unknown>;
}

interface CreateOrderResponse {
  orderCode: string;
  accessToken: string;
  estimatedCompletionAt: string;
  totalAmount: number;
  instruction: {
    method: string;
    accountLabel: string;
    accountDetail: string;
    instructions: string;
  };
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

  // Idempotency key dari header
  const idempotencyKey = req.headers.get("idempotency-key");
  if (!idempotencyKey) {
    return new Response(JSON.stringify({ error: "Missing idempotency-key header" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const body: CreateOrderRequest = await req.json();

    // Validasi dasar
    const validKinds = [
      "ebook", "invitation_digital", "invitation_print",
      "website", "aplikasi", "ai_applications", "prompt_ai_tools",
      "konten_medsos", "presentasi_slide", "dokumen_legalitas",
      "identitas_mockup", "ai_automation", "analisis_strategi",
      "google_bisnis_maps", "umkm_support"
    ];

    if (!validKinds.includes(body.orderKind)) {
      return new Response(JSON.stringify({ error: "Invalid order kind" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!["dana", "ovo", "qris"].includes(body.paymentMethod)) {
      return new Response(JSON.stringify({ error: "Invalid payment method" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!body.customerName?.trim()) {
      return new Response(JSON.stringify({ error: "Customer name required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!body.customerWhatsApp?.trim()) {
      return new Response(JSON.stringify({ error: "WhatsApp required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!body.intakeData || typeof body.intakeData !== "object") {
      return new Response(JSON.stringify({ error: "Intake data required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Supabase service role client
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { persistSession: false },
    });

    // Cek idempotency key (simpan di temp table atau cache)
    // Untuk MVP, gunakan RPC yang handle duplicate order_code
    // Pilih RPC berdasarkan orderKind
    let rpcName = "create_generic_order";
    let rpcParams: Record<string, unknown> = {
      p_product_id: body.productId,
      p_plan_id: body.planId,
      p_order_kind: body.orderKind,
      p_payment_method: body.paymentMethod,
      p_customer_name: body.customerName.trim(),
      p_customer_email: body.customerEmail?.trim().toLowerCase() || null,
      p_customer_whatsapp: body.customerWhatsApp.trim(),
      p_intake_data: body.intakeData,
      p_estimate: body.estimate || null,
    };

    // Khusus ebook & invitation pakai RPC spesifik
    if (body.orderKind === "ebook") {
      rpcName = "create_ebook_order";
      rpcParams = {
        p_product_id: body.productId,
        p_payment_method: body.paymentMethod,
        p_customer_name: body.customerName.trim(),
        p_customer_email: body.customerEmail?.trim().toLowerCase() || "",
        p_customer_whatsapp: body.customerWhatsApp.trim(),
      };
    } else if (body.orderKind === "invitation_digital" || body.orderKind === "invitation_print") {
      rpcName = "create_invitation_order";
      // Extract invitation-specific fields from intakeData
      const intake = body.intakeData as Record<string, unknown>;
      rpcParams = {
        p_product_id: body.productId,
        p_design_id: intake.designId as string,
        p_payment_method: body.paymentMethod,
        p_customer_name: body.customerName.trim(),
        p_customer_email: body.customerEmail?.trim().toLowerCase() || null,
        p_customer_whatsapp: body.customerWhatsApp.trim(),
        p_quantity: (intake.quantity as number) || null,
        p_option_ids: (intake.optionIds as string[]) || [],
        p_answers: intake.answers as Record<string, unknown>,
        p_recipient: intake.recipient as Record<string, unknown> || null,
        p_estimate: body.estimate as Record<string, unknown> || null,
      };
    }

    const { data, error } = await supabase.rpc(rpcName, rpcParams);

    if (error) {
      console.error("RPC error:", error);
      return new Response(JSON.stringify({ error: error.message }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const result = data as { order: Record<string, unknown>; access_token: string };
    const order = result.order;
    const accessToken = result.access_token;

    const response: CreateOrderResponse = {
      orderCode: order.order_code as string,
      accessToken,
      estimatedCompletionAt: order.estimated_completion_at as string,
      totalAmount: Number(order.total_amount),
      instruction: order.instruction_snapshot as {
        method: string;
        accountLabel: string;
        accountDetail: string;
        instructions: string;
      },
    };

    return new Response(JSON.stringify(response), {
      status: 201,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("Create order error:", err);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});