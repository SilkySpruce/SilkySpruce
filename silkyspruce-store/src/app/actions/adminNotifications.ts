"use server";

import { Resend } from 'resend';
import { createClient } from '@supabase/supabase-js';

const resend = new Resend(process.env.RESEND_API_KEY);

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

const STATUS_MESSAGES: Record<string, { title: string; message: (orderNum: string) => string }> = {
  Pending: {
    title: 'Order Pending',
    message: (n) => `Your order #${n} is pending confirmation.`,
  },
  Processing: {
    title: 'Order Processing',
    message: (n) => `Good news! Your order #${n} is being packed and prepared.`,
  },
  Shipped: {
    title: 'Order Shipped',
    message: (n) => `Your order #${n} is on its way!`,
  },
  Delivered: {
    title: 'Order Delivered',
    message: (n) => `Your order #${n} has been delivered. Enjoy your Silky Spruce routine!`,
  },
  Cancelled: {
    title: 'Order Cancelled',
    message: (n) => `Your order #${n} has been cancelled. Reach out if you have any questions.`,
  },
  Collected: {
    title: 'Order Collected',
    message: (n) => `Your order #${n} has been collected. Thank you for choosing Silky Spruce!`,
  },
};

export async function updateOrderStatusAndNotify(orderId: string, newStatus: string) {
  const { data: order, error } = await supabaseAdmin
    .from('orders')
    .update({ status: newStatus })
    .eq('id', orderId)
    .select('id, order_number, user_id')
    .single();

  if (error || !order) {
    return { success: false, error: error?.message || 'Order not found.' };
  }

  if (order.user_id) {
    const template = STATUS_MESSAGES[newStatus] || {
      title: `Order ${newStatus}`,
      message: (n: string) => `Your order #${n} status has been updated to ${newStatus}.`,
    };

    await supabaseAdmin.from('notifications').insert([{
      user_id: order.user_id,
      type: 'order_status',
      title: template.title,
      message: template.message(order.order_number),
      link: '/account?tab=orders',
    }]);
  }

  return { success: true };
}

export async function fetchAllInquiries() {
  const { data, error } = await supabaseAdmin
    .from('inquiries')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) return { success: false, data: [], error: error.message };
  return { success: true, data: data || [] };
}

export async function getInquiryForModal(inquiryId: string) {
  const { data, error } = await supabaseAdmin
    .from('inquiries')
    .select('id, subject, message, admin_reply, replied_at, created_at, status')
    .eq('id', inquiryId)
    .single();

  if (error || !data) return { success: false, data: null };
  return { success: true, data };
}

export async function replyToInquiry(inquiryId: string, replyText: string) {
  const cleanReply = replyText.trim();
  if (!cleanReply) {
    return { success: false, error: 'Reply cannot be empty.' };
  }

  const { data: inquiry, error: fetchErr } = await supabaseAdmin
    .from('inquiries')
    .select('*')
    .eq('id', inquiryId)
    .single();

  if (fetchErr || !inquiry) {
    return { success: false, error: 'Inquiry not found.' };
  }

  const { error: updateErr } = await supabaseAdmin
    .from('inquiries')
    .update({
      admin_reply: cleanReply,
      status: 'Replied',
      replied_at: new Date().toISOString(),
    })
    .eq('id', inquiryId);

  if (updateErr) {
    return { success: false, error: updateErr.message };
  }

  // Send email reply to the customer
  await resend.emails.send({
    from: 'Silky Spruce <hello@silkyspruce.com>',
    to: inquiry.email,
    subject: `Re: ${inquiry.subject || 'Your Inquiry'} - Silky Spruce`,
    html: `
      <div style="font-family: sans-serif; color: #111;">
        <h2>Hi ${inquiry.name.split(' ')[0]},</h2>
        <p>${cleanReply.replace(/\n/g, '<br/>')}</p>
        <div style="background-color: #f9fafb; padding: 14px; margin: 20px 0; border-left: 3px solid #D4AF37;">
          <p style="margin: 0; font-size: 0.85em; color: #666;"><strong>Your original message:</strong></p>
          <p style="margin: 6px 0 0; font-size: 0.9em; color: #444;">${inquiry.message.replace(/\n/g, '<br/>')}</p>
        </div>
        <p>Warmly,<br/>The Silky Spruce Team</p>
      </div>
    `,
  });

  // Create in-app notification with full reply and inquiry reference for the modal
  if (inquiry.user_id) {
    await supabaseAdmin.from('notifications').insert([{
      user_id: inquiry.user_id,
      type: 'inquiry_reply',
      title: 'Support Replied to Your Inquiry',
      message: cleanReply,
      link: `/contact-us?inquiry=${inquiry.id}`,
    }]);
  }

  return { success: true };
}