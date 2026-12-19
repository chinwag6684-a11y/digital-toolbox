import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

interface ConvertRequestRequest {
  requestId: string;
  productId: string;
  planId: string;
  orderKind: string;
  paymentMethod: "dana" | "ovo" | "qris";
  // customer info akan diambil dari service_request
  intakeData: Record<string, unknown>;
  estimate?: Record<string, unknown>;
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

  const authHeader = req.headers.get("authorization");
  if (!authHeader) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const body: ConvertRequestRequest = await req.json();

    if (!body.requestId || !body.productId || !body.planId || !body.orderKind) {
      return new Response(JSON.stringify({ error: "Missing required fields" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { persistSession: false },
      global: { headers: { Authorization: authHeader } },
    });

    // Verifikasi admin
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return new Response(JSON.stringify({ error: "Invalid token" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (!profile || profile.role !== "admin") {
      return new Response(JSON.stringify({ error: "Admin only" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Ambil service_request untuk data customer
    const { data: request, error: reqError } = await supabase
      .from("service_requests")
      .select("*")
      .eq("id", body.requestId)
      .single();

    if (reqError || !request) {
      return new Response(JSON.stringify({ error: "Request not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (request.status !== "approved_converted") {
      return new Response(JSON.stringify({ error: "Request not approved for conversion" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Buat order via RPC yang sesuai
    let rpcName = "create_generic_order";
    let rpcParams: Record<string, unknown> = {
      p_product_id: body.productId,
      p_plan_id: body.planId,
      p_order_kind: body.orderKind,
      p_payment_method: body.paymentMethod,
      p_customer_name: request.contact_name,
      p_customer_email: request.email,
      p_customer_whatsapp: request.phone,
      p_intake_data: body.intakeData,
      p_estimate: body.estimate || null,
    };

    // Khusus invitation
    if (body.orderKind === "invitation_digital" || body.orderKind === "invitation_print") {
      rpcName = "create_invitation_order";
      const intake = body.intakeData as Record<string, unknown>;
      rpcParams = {
        p_product_id: body.productId,
        p_design_id: intake.designId as string,
        p_payment_method: body.paymentMethod,
        p_customer_name: request.contact_name,
        p_customer_email: request.email,
        p_customer_whatsapp: request.phone,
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

    // Update quotation status ke approved (sudah done di RPC tapi pastikan)
    await supabase
      .from("quotations")
      .update({ status: "approved" })
      .eq("request_id", body.requestId);

    const result = data as { order: Record<string, unknown>; access_token: string };
    const order = result.order;
    const accessToken = result.access_token;

    return new Response(JSON.stringify({
      orderCode: order.order_code,
      accessToken,
      message: "Order berhasil dibuat dari penawaran",
      order: result.order,
    }), {
      status: 201,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("Convert request error:", err);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});