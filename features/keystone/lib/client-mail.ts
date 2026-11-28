// Emails the agency sends to its clients (and one to itself) as a trip moves along:
// request received, proposal ready, invoice to pay, payment receipt, refund.
// An email is sent after the action is saved. If sending fails the action still stands and the failure is logged;
// staff always have the client link on screen as well.
import { createTransport } from "nodemailer";
import { emailButton, emailLayout, emailMuted, emailPanel, emailParagraph, emailTotals, escapeHtml } from "./email-layout";

type Agency = { name: string; email: string; phone: string };
type Message = { to: string; subject: string; title: string; preheader: string; body: string };

let transport: ReturnType<typeof createTransport> | null = null;
function mailer() {
  if (!process.env.SMTP_HOST) return null;
  // @ts-ignore nodemailer accepts the port as a string
  transport ||= createTransport({ host: process.env.SMTP_HOST, port: process.env.SMTP_PORT, auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD } });
  return transport;
}

/** Addresses nobody can receive mail at (RFC 2606 reserved names). Sending to them only produces bounces. */
export function deliverable(email: unknown): email is string {
  const v = String(email || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return false;
  const host = v.split("@")[1];
  return !/(^|\.)(example|test|invalid|localhost)$/.test(host) && !/(^|\.)example\.(com|org|net)$/.test(host);
}

export function baseUrl() {
  return (process.env.SMTP_STORE_LINK || process.env.NEXT_PUBLIC_APP_URL || "").replace(/\/+$/, "");
}

export function emailMoney(cents: number, currency = "USD") {
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format((cents || 0) / 100);
}

async function agencyOf(db: any): Promise<Agency> {
  const a = await db.agencySettings.findFirst({ select: { name: true, email: true, phone: true } }).catch(() => null);
  return { name: a?.name || "Your travel advisor", email: a?.email || "", phone: a?.phone || "" };
}

/** The "From" address keeps the configured mailbox and shows the agency's own name. */
function fromHeader(agency: Agency) {
  const raw = process.env.SMTP_FROM || "";
  const address = /<([^>]+)>/.exec(raw)?.[1] || raw.trim();
  return address ? { name: agency.name, address } : undefined;
}

async function send(db: any, build: (agency: Agency, url: string) => Message | null): Promise<string | null> {
  try {
    const smtp = mailer();
    if (!smtp) return null;
    const agency = await agencyOf(db);
    const message = build(agency, baseUrl());
    if (!message || !deliverable(message.to)) return null;
    const footer = [agency.phone ? `Call ${escapeHtml(agency.phone)}` : "", "Reply to this email to reach your advisor."].filter(Boolean).join(" · ");
    await smtp.sendMail({
      to: message.to,
      from: fromHeader(agency),
      ...(deliverable(agency.email) ? { replyTo: agency.email } : {}),
      subject: message.subject,
      html: emailLayout({ storeName: agency.name, preheader: message.preheader, title: message.title, body: message.body, footerNote: footer, ...(agency.email ? { supportEmail: agency.email } : {}) }),
    });
    return message.to;
  } catch (e: any) {
    console.error("Client email failed:", e?.message || e);
    return null;
  }
}

const hello = (name?: string | null) => emailParagraph(`Hi ${escapeHtml(String(name || "").trim().split(/\s+/)[0] || "there")},`);

export async function mailInquiryReceived(db: any, inquiry: { name: string; email: string; destinations?: string; partySize?: number }) {
  const client = await send(db, (agency) => ({
    to: inquiry.email,
    subject: `We have your trip request · ${agency.name}`,
    title: "We have your trip request",
    preheader: "An advisor will write back with trip options and prices.",
    body: `${hello(inquiry.name)}${emailParagraph(`Thank you for asking ${escapeHtml(agency.name)} to plan your trip. An advisor will write back with trip options and prices.`)}${inquiry.destinations ? emailPanel(`<strong>Your request</strong><br>${escapeHtml(inquiry.destinations)}${inquiry.partySize ? `<br>${inquiry.partySize} ${inquiry.partySize === 1 ? "traveler" : "travelers"}` : ""}`) : ""}${emailMuted("Nothing is booked or charged until you accept an option.")}`,
  }));
  await send(db, (agency, url) => ({
    to: agency.email,
    subject: `New trip request from ${inquiry.name}`,
    title: "New trip request",
    preheader: `${inquiry.name} asked for a trip.`,
    body: `${emailPanel(`<strong>${escapeHtml(inquiry.name)}</strong><br>${escapeHtml(inquiry.email)}${inquiry.destinations ? `<br>${escapeHtml(inquiry.destinations)}` : ""}`)}${url ? emailButton("Open inquiries", `${url}/dashboard/platform/inquiries`) : ""}`,
  }));
  return client;
}

export async function mailProposal(db: any, proposalId: string, token: string) {
  const p = await db.proposal.findUnique({ where: { id: proposalId }, select: { version: true, trip: { select: { title: true, client: { select: { name: true, email: true } } } } } }).catch(() => null);
  if (!p?.trip?.client?.email) return null;
  return send(db, (agency, url) => url ? ({
    to: p.trip.client.email,
    subject: `Your trip proposal: ${p.trip.title}`,
    title: "Your trip proposal is ready",
    preheader: `Options and prices for ${p.trip.title}.`,
    body: `${hello(p.trip.client.name)}${emailParagraph(`Your proposal for <strong>${escapeHtml(p.trip.title)}</strong> is ready. Open it to compare the options and prices and accept the one you want.`)}${emailButton("View proposal", `${url}/proposal/${token}`)}${emailMuted("Nothing is booked or charged until you accept an option.")}`,
  }) : null);
}

/** An invoice the client can pay online. `token` is the invoice's own link token. */
export async function mailInvoice(db: any, invoiceId: string, token: string) {
  const i = await db.clientInvoice.findUnique({ where: { id: invoiceId }, select: { number: true, totalCents: true, collectedCents: true, currencyCode: true, dueAt: true, partyId: true, lines: { select: { description: true, amountCents: true } }, trip: { select: { title: true, client: { select: { name: true, email: true } } } } } }).catch(() => null);
  // A party invoice on a group trip belongs to that party, not to the trip's main client.
  if (!i?.trip?.client?.email || i.partyId) return null;
  const due = i.totalCents - i.collectedCents;
  return send(db, (agency, url) => url ? ({
    to: i.trip.client.email,
    subject: `Invoice ${i.number} for ${i.trip.title}: ${emailMoney(due, i.currencyCode)}`,
    title: `Invoice ${i.number}`,
    preheader: `${emailMoney(due, i.currencyCode)} for ${i.trip.title}.`,
    body: `${hello(i.trip.client.name)}${emailParagraph(`Here is your invoice for <strong>${escapeHtml(i.trip.title)}</strong>.`)}${emailTotals([...i.lines.map((l: any) => ({ label: l.description, value: emailMoney(l.amountCents, i.currencyCode) })), { label: "Amount due", value: emailMoney(due, i.currencyCode) }])}${i.dueAt ? emailMuted(`Due ${new Date(i.dueAt).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" })}`) : ""}${emailButton("Pay invoice", `${url}/invoice/${token}`)}`,
  }) : null);
}

export async function mailPaymentReceipt(db: any, paymentId: string) {
  const pay = await db.payment.findUnique({ where: { id: paymentId }, select: { amount: true, currencyCode: true, processedAt: true, order: { select: { number: true, totalCents: true, collectedCents: true, trip: { select: { title: true, tripNumber: true, client: { select: { name: true, email: true } } } } } } } }).catch(() => null);
  const inv = pay?.order;
  if (!inv?.trip?.client?.email) return null;
  const left = inv.totalCents - inv.collectedCents;
  return send(db, (agency, url) => ({
    to: inv.trip.client.email,
    subject: `Payment received: ${emailMoney(pay.amount, pay.currencyCode)} for ${inv.trip.title}`,
    title: "Payment received",
    preheader: `We received ${emailMoney(pay.amount, pay.currencyCode)}. Thank you.`,
    body: `${hello(inv.trip.client.name)}${emailParagraph(`We received your payment for <strong>${escapeHtml(inv.trip.title)}</strong>. Thank you.`)}${emailTotals([{ label: `Invoice ${inv.number}`, value: emailMoney(inv.totalCents, pay.currencyCode) }, { label: "Paid by card", value: emailMoney(pay.amount, pay.currencyCode) }, { label: "Left to pay on this invoice", value: emailMoney(left, pay.currencyCode) }])}${emailMuted(`Trip ${escapeHtml(inv.trip.tripNumber)} · invoice ${escapeHtml(inv.number)}. Keep these to find your booking${url ? ` at ${escapeHtml(url)}/lookup` : ""}.`)}`,
  }));
}

export async function mailRefund(db: any, refundId: string) {
  const r = await db.refund.findUnique({ where: { id: refundId }, select: { amount: true, currencyCode: true, order: { select: { number: true, trip: { select: { title: true, client: { select: { name: true, email: true } } } } } } } }).catch(() => null);
  const inv = r?.order;
  if (!inv?.trip?.client?.email) return null;
  return send(db, () => ({
    to: inv.trip.client.email,
    subject: `Refund of ${emailMoney(r.amount, r.currencyCode)} for ${inv.trip.title}`,
    title: "Your refund is on its way",
    preheader: `${emailMoney(r.amount, r.currencyCode)} is going back to your card.`,
    body: `${hello(inv.trip.client.name)}${emailParagraph(`We refunded <strong>${emailMoney(r.amount, r.currencyCode)}</strong> to the card you paid with, for invoice ${escapeHtml(inv.number)} on <strong>${escapeHtml(inv.trip.title)}</strong>.`)}${emailMuted("Banks usually show a refund within 5 to 10 business days.")}`,
  }));
}
