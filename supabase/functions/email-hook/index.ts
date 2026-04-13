import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { Resend } from "https://esm.sh/resend@4.0.0";

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface EmailData {
  user: {
    email: string;
    id: string;
  };
  email_data: {
    token?: string;
    token_hash?: string;
    redirect_to?: string;
    email_action_type: string;
    site_url: string;
  };
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const payload: EmailData = await req.json();
    console.log("=== Email Hook Triggered ===");
    console.log("Email action type:", payload.email_data.email_action_type);
    console.log("Recipient:", payload.user.email);
    console.log("Has token_hash:", !!payload.email_data.token_hash);

    const { user, email_data } = payload;
    const { email_action_type, token_hash, redirect_to, site_url } = email_data;

    if (!token_hash) {
      console.error("Missing token_hash in email data");
      throw new Error("Missing token_hash");
    }

    let emailHtml = "";
    let subject = "";

    // Handle different email types
    switch (email_action_type) {
      case "signup":
        subject = "Welcome to SheSells Practice Portal";
        emailHtml = generateSignupEmail(user.email, token_hash, redirect_to || site_url);
        break;

      case "recovery":
        subject = "Reset Your Password - SheSells Practice Portal";
        emailHtml = generatePasswordResetEmail(user.email, token_hash, redirect_to || site_url);
        break;

      case "magic_link":
        subject = "Your Login Link - SheSells Practice Portal";
        emailHtml = generateMagicLinkEmail(user.email, token_hash, redirect_to || site_url);
        break;

      case "email_change":
        subject = "Confirm Your Email Change - SheSells Practice Portal";
        emailHtml = generateEmailChangeEmail(user.email, token_hash, redirect_to || site_url);
        break;

      default:
        console.error("Unknown email action type:", email_action_type);
        return new Response(JSON.stringify({ error: "Unknown email type" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
    }

    console.log("Attempting to send email via Resend...");
    console.log("Subject:", subject);

    const emailResponse = await resend.emails.send({
      from: "SheSells Practice Portal <shesells@shesellswithbrooke.shop>",
      to: [user.email],
      subject,
      html: emailHtml,
    });

    console.log("✓ Email sent successfully via Resend");
    console.log("Resend response:", JSON.stringify(emailResponse, null, 2));

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: any) {
    console.error("✗ Error in email-hook function:");
    console.error("Error message:", error.message);
    console.error("Error details:", JSON.stringify(error, null, 2));
    
    return new Response(JSON.stringify({ 
      error: error.message,
      details: error.toString()
    }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
};

function generateSignupEmail(email: string, tokenHash: string, redirectUrl: string): string {
  const confirmUrl = `${Deno.env.get("SUPABASE_URL")}/auth/v1/verify?token=${tokenHash}&type=signup&redirect_to=${redirectUrl}`;
  
  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Welcome to SheSells Practice Portal</title>
      </head>
      <body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif; background-color: #f5f5f5;">
        <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f5f5f5; padding: 40px 0;">
          <tr>
            <td align="center">
              <table width="600" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
                <tr>
                  <td style="padding: 40px;">
                    <h1 style="color: #591c19; font-size: 28px; margin: 0 0 24px 0; font-weight: 600;">Welcome to SheSells Practice Portal</h1>
                    <p style="color: #333333; font-size: 16px; line-height: 24px; margin: 0 0 24px 0;">
                      Thank you for signing up! Please confirm your email address to get started.
                    </p>
                    <table width="100%" cellpadding="0" cellspacing="0">
                      <tr>
                        <td align="center" style="padding: 24px 0;">
                          <a href="${confirmUrl}" style="background-color: #591c19; color: #ffffff; text-decoration: none; padding: 14px 32px; border-radius: 6px; font-size: 16px; font-weight: 600; display: inline-block;">Confirm Your Email</a>
                        </td>
                      </tr>
                    </table>
                    <p style="color: #666666; font-size: 14px; line-height: 20px; margin: 24px 0 0 0;">
                      If you didn't create an account, you can safely ignore this email.
                    </p>
                  </td>
                </tr>
                <tr>
                  <td style="padding: 24px 40px; border-top: 1px solid #eeeeee;">
                    <p style="color: #999999; font-size: 12px; line-height: 18px; margin: 0;">
                      © ${new Date().getFullYear()} SheSells Practice Portal. All rights reserved.
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </body>
    </html>
  `;
}

function generatePasswordResetEmail(email: string, tokenHash: string, redirectUrl: string): string {
  const resetUrl = `${redirectUrl}?reset=true#access_token=${tokenHash}&type=recovery`;
  
  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Reset Your Password</title>
      </head>
      <body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif; background-color: #f5f5f5;">
        <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f5f5f5; padding: 40px 0;">
          <tr>
            <td align="center">
              <table width="600" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
                <tr>
                  <td style="padding: 40px;">
                    <h1 style="color: #591c19; font-size: 28px; margin: 0 0 24px 0; font-weight: 600;">Reset Your Password</h1>
                    <p style="color: #333333; font-size: 16px; line-height: 24px; margin: 0 0 24px 0;">
                      We received a request to reset your password for your SheSells Practice Portal account.
                    </p>
                    <table width="100%" cellpadding="0" cellspacing="0">
                      <tr>
                        <td align="center" style="padding: 24px 0;">
                          <a href="${resetUrl}" style="background-color: #591c19; color: #ffffff; text-decoration: none; padding: 14px 32px; border-radius: 6px; font-size: 16px; font-weight: 600; display: inline-block;">Reset Password</a>
                        </td>
                      </tr>
                    </table>
                    <p style="color: #666666; font-size: 14px; line-height: 20px; margin: 24px 0 0 0;">
                      If you didn't request a password reset, you can safely ignore this email. Your password will remain unchanged.
                    </p>
                    <p style="color: #999999; font-size: 12px; line-height: 18px; margin: 16px 0 0 0;">
                      This link will expire in 1 hour for security reasons.
                    </p>
                  </td>
                </tr>
                <tr>
                  <td style="padding: 24px 40px; border-top: 1px solid #eeeeee;">
                    <p style="color: #999999; font-size: 12px; line-height: 18px; margin: 0;">
                      © ${new Date().getFullYear()} SheSells Practice Portal. All rights reserved.
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </body>
    </html>
  `;
}

function generateMagicLinkEmail(email: string, tokenHash: string, redirectUrl: string): string {
  const magicUrl = `${Deno.env.get("SUPABASE_URL")}/auth/v1/verify?token=${tokenHash}&type=magiclink&redirect_to=${redirectUrl}`;
  
  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Your Login Link</title>
      </head>
      <body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif; background-color: #f5f5f5;">
        <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f5f5f5; padding: 40px 0;">
          <tr>
            <td align="center">
              <table width="600" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
                <tr>
                  <td style="padding: 40px;">
                    <h1 style="color: #591c19; font-size: 28px; margin: 0 0 24px 0; font-weight: 600;">Your Login Link</h1>
                    <p style="color: #333333; font-size: 16px; line-height: 24px; margin: 0 0 24px 0;">
                      Click the button below to securely log in to your SheSells Practice Portal account.
                    </p>
                    <table width="100%" cellpadding="0" cellspacing="0">
                      <tr>
                        <td align="center" style="padding: 24px 0;">
                          <a href="${magicUrl}" style="background-color: #591c19; color: #ffffff; text-decoration: none; padding: 14px 32px; border-radius: 6px; font-size: 16px; font-weight: 600; display: inline-block;">Log In</a>
                        </td>
                      </tr>
                    </table>
                    <p style="color: #666666; font-size: 14px; line-height: 20px; margin: 24px 0 0 0;">
                      If you didn't request this login link, you can safely ignore this email.
                    </p>
                  </td>
                </tr>
                <tr>
                  <td style="padding: 24px 40px; border-top: 1px solid #eeeeee;">
                    <p style="color: #999999; font-size: 12px; line-height: 18px; margin: 0;">
                      © ${new Date().getFullYear()} SheSells Practice Portal. All rights reserved.
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </body>
    </html>
  `;
}

function generateEmailChangeEmail(email: string, tokenHash: string, redirectUrl: string): string {
  const confirmUrl = `${Deno.env.get("SUPABASE_URL")}/auth/v1/verify?token=${tokenHash}&type=email_change&redirect_to=${redirectUrl}`;
  
  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Confirm Email Change</title>
      </head>
      <body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif; background-color: #f5f5f5;">
        <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f5f5f5; padding: 40px 0;">
          <tr>
            <td align="center">
              <table width="600" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
                <tr>
                  <td style="padding: 40px;">
                    <h1 style="color: #591c19; font-size: 28px; margin: 0 0 24px 0; font-weight: 600;">Confirm Your Email Change</h1>
                    <p style="color: #333333; font-size: 16px; line-height: 24px; margin: 0 0 24px 0;">
                      We received a request to change your email address. Please confirm this change by clicking the button below.
                    </p>
                    <table width="100%" cellpadding="0" cellspacing="0">
                      <tr>
                        <td align="center" style="padding: 24px 0;">
                          <a href="${confirmUrl}" style="background-color: #591c19; color: #ffffff; text-decoration: none; padding: 14px 32px; border-radius: 6px; font-size: 16px; font-weight: 600; display: inline-block;">Confirm Email Change</a>
                        </td>
                      </tr>
                    </table>
                    <p style="color: #666666; font-size: 14px; line-height: 20px; margin: 24px 0 0 0;">
                      If you didn't request this change, please contact support immediately.
                    </p>
                  </td>
                </tr>
                <tr>
                  <td style="padding: 24px 40px; border-top: 1px solid #eeeeee;">
                    <p style="color: #999999; font-size: 12px; line-height: 18px; margin: 0;">
                      © ${new Date().getFullYear()} SheSells Practice Portal. All rights reserved.
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </body>
    </html>
  `;
}

serve(handler);