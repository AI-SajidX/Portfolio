
import { NextResponse } from "next/server";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request) {
  try {
    const body = await request.json();

    const name = String(body?.name || "").trim();
    const email = String(body?.email || "").trim();
    const subject = String(body?.subject || "").trim();
    const message = String(body?.message || "").trim();

    // Validate input
    if (!name || name.length < 2) {
      return NextResponse.json(
        { ok: false, error: "Please enter your name (at least 2 characters)." },
        { status: 400 }
      );
    }

    if (!EMAIL_REGEX.test(email)) {
      return NextResponse.json(
        { ok: false, error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    if (!subject || subject.length < 3) {
      return NextResponse.json(
        { ok: false, error: "Please enter a subject (at least 3 characters)." },
        { status: 400 }
      );
    }

    if (!message || message.length < 10) {
      return NextResponse.json(
        { ok: false, error: "Message must contain at least 10 characters." },
        { status: 400 }
      );
    }

    // Environment variables
    const resendKey = process.env.RESEND_API_KEY;
    const toEmail = process.env.CONTACT_TO_EMAIL;
    const fromEmail =
      process.env.CONTACT_FROM_EMAIL ||
      "SajidX Portfolio <onboarding@resend.dev>";

    // Option 1: Resend
    if (resendKey && toEmail) {
      const resendRes = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [toEmail],
          reply_to: email,
          subject: `[SajidX Portfolio] ${subject}`,
          text: `
New message from your portfolio website.

Name: ${name}
Email: ${email}
Subject: ${subject}

Message:
${message}
          `,
        }),
      });

      const responseData = await resendRes.json().catch(() => ({}));

      if (!resendRes.ok) {
        console.error("Resend API Error:", responseData);

        return NextResponse.json(
          {
            ok: false,
            error:
              responseData.message ||
              "Email provider rejected the request. Please try again later.",
          },
          { status: 502 }
        );
      }

      return NextResponse.json({
        ok: true,
        message: "Thank you! Your message has been sent successfully.",
      });
    }

    // Option 2: Formspree fallback
    const formspreeEndpoint = process.env.FORMSPREE_ENDPOINT;

    if (formspreeEndpoint) {
      const formRes = await fetch(formspreeEndpoint, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name,
          email,
          subject,
          message,
        }),
      });

      const formData = await formRes.json().catch(() => ({}));

      if (!formRes.ok) {
        console.error("Formspree API Error:", formData);

        return NextResponse.json(
          {
            ok: false,
            error: "Form service rejected your message. Please try again later.",
          },
          { status: 502 }
        );
      }

      return NextResponse.json({
        ok: true,
        message: "Thank you! Your message has been sent successfully.",
      });
    }

    // No email service configured
    return NextResponse.json(
      {
        ok: false,
        configured: false,
        error:
          "Email delivery is not configured. Please configure your email service.",
      },
      { status: 503 }
    );
  } catch (error) {
    console.error("Contact API Error:", error);

    return NextResponse.json(
      {
        ok: false,
        error: "Something went wrong. Please try again later.",
      },
      { status: 500 }
    );
  }
}
