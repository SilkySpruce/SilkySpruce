"use server";

import { Resend } from 'resend';
import { headers } from 'next/headers';
import { strictRatelimit } from '@/lib/ratelimit';
import { createClient } from '@supabase/supabase-js';

const resend = new Resend(process.env.RESEND_API_KEY);

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function sendContactEmail(formData: FormData) {
  const headersList = await headers();
  const ip = headersList.get('x-forwarded-for') ?? headersList.get('x-real-ip') ?? '127.0.0.1';

  const { success } = await strictRatelimit.limit(`strict_${ip}`);
  if (!success) {
    return { success: false, error: 'Too many requests. Please try again in a minute.' };
  }

  const firstName = String(formData.get('firstName') || '').trim();
  const lastName = String(formData.get('lastName') || '').trim();
  const email = String(formData.get('email') || '').trim();
  const message = String(formData.get('message') || '').trim();
  const subject = String(formData.get('subject') || 'General Inquiry').trim();
  const userId = String(formData.get('userId') || '').trim() || null;

  if (!firstName || !email || !message) {
    return { success: false, error: 'Please fill in all required fields.' };
  }

  const fullName = `${firstName} ${lastName}`.trim();

  try {
    // 1. Save inquiry to Supabase
    const { error: dbError } = await supabaseAdmin
      .from('inquiries')
      .insert([{
        user_id: userId,
        name: fullName,
        email,
        subject,
        message,
        status: 'Open',
      }]);

    if (dbError) {
      console.error('Inquiry DB error:', dbError);
      return { success: false, error: 'Failed to save your inquiry. Please try again.' };
    }

    // 2. Send email to Admin
    const adminEmailPromise = resend.emails.send({
      from: 'Silky Spruce <hello@silkyspruce.com>',
      to: 'fountaincreations@gmail.com',
      replyTo: email,
      subject: `New Message from ${fullName}`,
      text: `Name: ${fullName}\nEmail: ${email}\n\nMessage:\n${message}`,
    });

    // 3. Send automatic confirmation email to Customer
    const customerEmailPromise = resend.emails.send({
      from: 'Silky Spruce <hello@silkyspruce.com>',
      to: email,
      subject: `We've received your message - Silky Spruce`,
      html: `
        <div style="font-family: sans-serif; color: #111;">
          <h2>Thank you for reaching out, ${firstName}!</h2>
          <p>We have received your inquiry and our team will get back to you shortly.</p>
          <div style="background-color: #f9fafb; padding: 16px; margin: 20px 0; border-left: 3px solid #D4AF37;">
            <p style="margin: 0; font-size: 0.9em; color: #555;"><strong>Your message:</strong></p>
            <p style="margin: 8px 0 0;">${message.replace(/\n/g, '<br/>')}</p>
          </div>
          <p>Warmly,<br/>The Silky Spruce Team</p>
        </div>
      `,
    });

    const [adminRes, customerRes] = await Promise.all([adminEmailPromise, customerEmailPromise]);

    if (adminRes.error) {
      return { success: false, error: adminRes.error.message };
    }
    if (customerRes.error) {
      console.error('Customer confirmation email error:', customerRes.error);
    }

    // 4. Create in-app notification if the user is logged in
    if (userId) {
      await supabaseAdmin
        .from('notifications')
        .insert([{
          user_id: userId,
          type: 'inquiry_received',
          title: 'Inquiry Received',
          message: 'We received your message and will reply shortly.',
          link: '/account',
        }]);
    }

    return { success: true, data: adminRes.data };
  } catch (error) {
    console.error('sendContactEmail error:', error);
    return { success: false, error: 'Failed to send email' };
  }
}