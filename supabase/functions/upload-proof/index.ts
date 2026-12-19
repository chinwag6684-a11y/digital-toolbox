import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

interface UploadProofRequest {
  orderCode: string;
  accessToken: string;
  file: {
    name: string;
    type: string;
    size: number;
    base64: string; // base64 encoded file content
  };
  kind?: "product" | "shipping";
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
    const body: UploadProofRequest = await req.json();

    if (!body.orderCode?.trim() || !body.accessToken?.trim()) {
      return new Response(JSON.stringify({ error: "Order code and access token required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!body.file?.base64) {
      return new Response(JSON.stringify({ error: "File content required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Validasi file
    const allowedTypes = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
    if (!allowedTypes.includes(body.file.type)) {
      return new Response(JSON.stringify({ error: "Invalid file type" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (body.file.size > 5 * 1024 * 1024) {
      return new Response(JSON.stringify({ error: "File too large (max 5MB)" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { persistSession: false },
    });

    // Upload file ke storage
    const fileName = `${Date.now()}-${body.file.name.replace(/[^a-zA-Z0-9.-]/g, "_")}`;
    const storagePath = `payment-proofs/${body.orderCode}/${fileName}`;

    const fileBuffer = Uint8Array.from(atob(body.file.base64), c => c.charCodeAt(0));

    const { error: uploadError } = await supabase.storage
      .from("payment-proofs")
      .upload(storagePath, fileBuffer, {
        contentType: body.file.type,
        upsert: false,
      });

    if (uploadError) {
      console.error("Storage upload error:", uploadError);
      return new Response(JSON.stringify({ error: "Failed to upload file" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Catat bukti ke database via RPC
    const { data, error } = await supabase.rpc("customer_upload_payment_proof", {
      p_order_code: body.orderCode.trim().toUpperCase(),
      p_access_token: body.accessToken.trim(),
      p_storage_path: storagePath,
      p_file_name: body.file.name,
      p_content_type: body.file.type,
      p_size_bytes: body.file.size,
      p_kind: body.kind || "product",
    });

    if (error) {
      // Hapus file yang sudah diupload jika RPC gagal
      await supabase.storage.from("payment-proofs").remove([storagePath]);
      console.error("RPC error:", error);
      return new Response(JSON.stringify({ error: error.message }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ success: true, proof: data }), {
      status: 201,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("Upload proof error:", err);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});