/**
 * WhatsApp en 1 toque (wa.me) con textos en criollo.
 * Sin APIs ni intermediarios: se abre WhatsApp con el mensaje listo y la persona lo manda.
 */
import { brandDisplayName } from "@/config/brand";
import { FREQUENCY_PLURAL, installmentLabel, planInstallmentCents } from "@/lib/business-rules";
import { formatDni } from "@/lib/codes";
import { dueLabel, formatDayLong } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import type { BrandSettings, Currency, DayKey, Frequency } from "@/types/domain";

/**
 * Link wa.me. Si la demo tiene "número de prueba", todos los mensajes van ahí.
 * Sin número: WhatsApp abre la lista de contactos.
 */
export function whatsappUrl(phone: string | null, text: string, brand?: Pick<BrandSettings, "demoWhatsappOverride">): string {
  const target = (brand?.demoWhatsappOverride || phone || "").replace(/\D/g, "");
  const base = target ? `https://wa.me/${target}` : "https://wa.me/";
  return `${base}?text=${encodeURIComponent(text)}`;
}

export function openWhatsapp(url: string): void {
  window.open(url, "_blank", "noopener,noreferrer");
}

function brandName(brand: BrandSettings): string {
  return brandDisplayName(brand.brandName);
}

export function reminderMessage(args: {
  brand: BrandSettings;
  customerFirstName: string;
  itemName: string;
  installmentNumber: number;
  amountCents: number;
  currency: Currency;
  dueDate: DayKey;
  today: DayKey;
}): string {
  const { brand } = args;
  const due = dueLabel(args.dueDate, args.today).toLowerCase();
  return [
    `Hola ${args.customerFirstName}, ¿cómo estás? Te escribimos de ${brandName(brand)}.`,
    `Te recordamos que la ${installmentLabel(args.installmentNumber)} de tu ${args.itemName} (${formatMoney(args.amountCents, args.currency)}) ${due}.`,
    `Podés transferir al alias *${brand.transferAlias}* o coordinar con tu cobrador. ¡Gracias!`,
  ].join("\n\n");
}

export function receiptMessage(args: {
  brand: BrandSettings;
  customerFirstName: string;
  receiptNumber: string;
  amountCents: number;
  lateFeeCents: number;
  currency: Currency;
  itemName: string;
  appliedDescription: string;
  outstandingCents: number;
  completed: boolean;
  certificateCode?: string | null;
  verifyUrl?: string | null;
}): string {
  const lines = [
    `*${args.brand.brandName}* — Recibo ${args.receiptNumber}`,
    `Hola ${args.customerFirstName}, recibimos tu pago de *${formatMoney(args.amountCents + args.lateFeeCents, args.currency)}* por tu ${args.itemName}.`,
    args.appliedDescription + ".",
  ];
  if (args.lateFeeCents > 0) {
    lines.push(`Incluye recargo por atraso: ${formatMoney(args.lateFeeCents, args.currency)}.`);
  }
  if (args.completed) {
    lines.push("🎉 ¡Terminaste de pagar! No tenés deuda pendiente.");
    if (args.certificateCode) {
      lines.push(
        `Tu Certificado de Libre de Deuda: ${args.certificateCode}${args.verifyUrl ? `\nComprobalo acá: ${args.verifyUrl}` : ""}`,
      );
    }
  } else {
    lines.push(`Te queda por pagar: ${formatMoney(args.outstandingCents, args.currency)}.`);
  }
  lines.push("¡Gracias por tu pago!");
  return lines.join("\n\n");
}

export function accessMessage(args: {
  brand: BrandSettings;
  customerFirstName: string;
  dni: string;
  pin: string;
  portalUrl: string;
}): string {
  return [
    `Hola ${args.customerFirstName}, te damos la bienvenida a ${brandName(args.brand)}.`,
    `Desde este link podés ver tus cuotas y tus recibos cuando quieras: ${args.portalUrl}`,
    `Para entrar usá tu DNI (${formatDni(args.dni)}) y este código de 6 números: *${args.pin}*`,
    "No se lo pases a nadie.",
  ].join("\n\n");
}

export function catalogMessage(args: {
  brand: BrandSettings;
  productName: string;
  identifierLabel: string | null;
  identifier: string | null;
  currency: Currency;
  plans: { downPaymentCents: number; installmentsCount: number; totalCents: number; frequency: Frequency }[];
}): string {
  const lines = [`*${args.productName}*`];
  if (args.identifier && args.identifierLabel) lines.push(`${args.identifierLabel}: ${args.identifier}`);
  lines.push("");
  lines.push("Planes disponibles:");
  for (const plan of args.plans) {
    const cuota = formatMoney(planInstallmentCents(plan), args.currency);
    const entrega = plan.downPaymentCents
      ? `Entrega inicial de ${formatMoney(plan.downPaymentCents, args.currency)} + `
      : "";
    lines.push(
      `• ${entrega}${plan.installmentsCount} cuotas ${FREQUENCY_PLURAL[plan.frequency]} de ${cuota} (total ${formatMoney(plan.totalCents, args.currency)})`,
    );
  }
  lines.push("");
  lines.push(`${brandName(args.brand)} — ${args.brand.slogan.toLowerCase().replace(/^./, (c) => c.toUpperCase())}`);
  return lines.join("\n");
}

export function customerPaidNoticeMessage(args: {
  brand: BrandSettings;
  customerFullName: string;
  dni: string;
  itemName: string;
  installmentNumber: number;
  amountCents: number;
  currency: Currency;
}): string {
  return [
    `Hola ${brandName(args.brand)}, soy ${args.customerFullName} (DNI ${formatDni(args.dni)}).`,
    `Acabo de transferir mi ${installmentLabel(args.installmentNumber)} de ${formatMoney(args.amountCents, args.currency)} por mi ${args.itemName} al alias ${args.brand.transferAlias}.`,
    "Les mando el comprobante por acá. ¡Gracias!",
  ].join("\n\n");
}

export function helpMessage(args: { brand: BrandSettings; customerFullName: string }): string {
  return `Hola ${brandName(args.brand)}, soy ${args.customerFullName}. Necesito una mano con mi cuenta.`;
}

export function certificateMessage(args: {
  brand: BrandSettings;
  customerFirstName: string;
  itemName: string;
  code: string;
  verifyUrl: string;
  issuedDay: DayKey;
}): string {
  return [
    `*${args.brand.brandName}* — Certificado de Libre de Deuda`,
    `${args.customerFirstName}, terminaste de pagar tu ${args.itemName} completo el ${formatDayLong(args.issuedDay, { withYear: true, weekday: false })}.`,
    `Código: *${args.code}*\nComprobalo acá: ${args.verifyUrl}`,
  ].join("\n\n");
}
