import { beforeEach, describe, expect, it } from "vitest";
import { buildSeed, SEED_CERTIFICATE_CODE, SEED_IDS } from "@/data/mock-seed";
import { addDays, dayKey } from "@/lib/dates";
import { toCents } from "@/lib/money";
import {
  approveLoan,
  confirmOwnerTransfer,
  createSale,
  handoverCash,
  registerPayment,
  voidPayment,
} from "@/store/commands";
import type { Actor, CommandContext, DemoData } from "@/store/demo-data";
import { moneyInHandByCollector } from "@/store/selectors";

const NOW = new Date("2026-12-02T15:00:00.000Z"); // 12:00 en Buenos Aires
const owner: Actor = { id: SEED_IDS.owner, role: "owner" };
const lucas: Actor = { id: SEED_IDS.lucas, role: "seller" };
let n = 0;
const ctx = (actor: Actor): CommandContext => ({
  now: NOW,
  actor,
  newId: () => `t-${(n += 1)}`,
  random: () => 0.42,
});

function op(data: DemoData, customerId: string, status = "active") {
  const found = data.operations.find((o) => o.customerId === customerId && o.status === status);
  if (!found) throw new Error(`No hay operación ${status} de ${customerId}`);
  return found;
}

describe("datos de ejemplo", () => {
  let data: DemoData;
  beforeEach(() => {
    data = buildSeed(NOW);
  });

  it("arma los escenarios de la reunión", () => {
    const today = dayKey(NOW);
    expect(data.counters.receipt).toBe(141);
    // Lucas tiene $185.000 + USD 50 en mano sin rendir.
    const lucasHand = moneyInHandByCollector(data).find((row) => row.collectorId === SEED_IDS.lucas);
    expect(lucasHand?.total.ARS).toBe(toCents(185_000));
    expect(lucasHand?.total.USD).toBe(toCents(50));
    // Raúl: Cuota 5 de la heladera vence en 2 días, 4 pagas.
    const raulFridge = data.operations.find((o) => o.customerId === SEED_IDS.raul && o.status === "active");
    const fridgeInstallments = data.installments.filter((i) => i.operationId === raulFridge?.id);
    expect(fridgeInstallments.filter((i) => i.paidCents === i.amountCents)).toHaveLength(4);
    expect(fridgeInstallments.find((i) => i.number === 5)?.dueDate).toBe(addDays(today, 2));
    // Certificado precargado.
    expect(data.certificates.find((c) => c.code === SEED_CERTIFICATE_CODE)?.status).toBe("valid");
    // Sofía espera aprobación; Jorge tiene una transferencia al dueño sin confirmar.
    expect(op(data, SEED_IDS.sofia, "pending_approval").principalCents).toBe(toCents(150_000));
    expect(data.payments.filter((p) => p.reconciliationStatus === "pending_owner_verification")).toHaveLength(1);
    // Stock como en el catálogo.
    expect(data.products.map((p) => p.stock)).toEqual([3, 1, 2, 4]);
    // Comisión de Ezequiel pendiente.
    const ezequiel = op(data, SEED_IDS.ezequiel);
    expect(data.commissions.find((c) => c.operationId === ezequiel.id)?.status).toBe("pending");
  });

  it("al rendir la caja de Lucas se habilita la comisión de Ezequiel", () => {
    const ezequiel = op(data, SEED_IDS.ezequiel);
    const result = handoverCash(data, { collectorId: SEED_IDS.lucas }, ctx(owner));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.handover.code).toBe("REND-000012");
    expect(result.handover.totals.ARS).toEqual({ cashCents: toCents(95_000), transferCents: toCents(90_000) });
    expect(result.commissionChanges.map((c) => [c.operationId, c.to])).toContainEqual([ezequiel.id, "eligible"]);
    expect(moneyInHandByCollector(result.data).find((r) => r.collectorId === SEED_IDS.lucas)).toBeUndefined();
  });

  it("cobro parcial de María en USD con recargo genera REC-000142", () => {
    const maria = op(data, SEED_IDS.maria);
    const result = registerPayment(
      data,
      { operationId: maria.id, amountCents: toCents(100), lateFeeCents: toCents(4), method: "cash", reference: null, note: null },
      ctx(lucas),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.outcome.payment.receiptNumber).toBe("REC-000142");
    expect(result.outcome.description).toBe("Completaste Cuota 2 y adelantaste USD 20 de Cuota 3");
    expect(result.outcome.payment.reconciliationStatus).toBe("unreconciled");
  });

  it("no deja pagar más que el saldo", () => {
    const maria = op(data, SEED_IDS.maria);
    const result = registerPayment(
      data,
      { operationId: maria.id, amountCents: toCents(10_000), lateFeeCents: 0, method: "cash", reference: null, note: null },
      ctx(lucas),
    );
    expect(result.ok).toBe(false);
  });

  it("saldar todo emite certificado y anular lo revoca y reabre", () => {
    const ezequiel = op(data, SEED_IDS.ezequiel);
    const paid = registerPayment(
      data,
      { operationId: ezequiel.id, amountCents: toCents(250_000), lateFeeCents: 0, method: "cash", reference: null, note: null },
      ctx(owner),
    );
    if (!paid.ok) throw new Error(paid.error);
    expect(paid.outcome.completed).toBe(true);
    expect(paid.outcome.certificate?.code).toMatch(/^NAPO-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
    expect(paid.data.operations.find((o) => o.id === ezequiel.id)?.status).toBe("completed");

    const voided = voidPayment(paid.data, { paymentId: paid.outcome.payment.id, reason: "Cargado dos veces" }, ctx(owner));
    if (!voided.ok) throw new Error(voided.error);
    expect(voided.reopened).toBe(true);
    expect(voided.data.operations.find((o) => o.id === ezequiel.id)?.status).toBe("active");
    expect(voided.data.certificates.find((c) => c.operationId === ezequiel.id)?.status).toBe("revoked");
    const outstanding = voided.data.installments
      .filter((i) => i.operationId === ezequiel.id)
      .reduce((s, i) => s + i.amountCents - i.paidCents, 0);
    expect(outstanding).toBe(toCents(250_000));
  });

  it("anular el cobro de la Cuota 1 vuelve la comisión a pendiente", () => {
    const ezequiel = op(data, SEED_IDS.ezequiel);
    const rendida = handoverCash(data, { collectorId: SEED_IDS.lucas }, ctx(owner));
    if (!rendida.ok) throw new Error(rendida.error);
    const cuota1Payment = rendida.data.payments.find((p) => p.operationId === ezequiel.id);
    if (!cuota1Payment) throw new Error();
    const voided = voidPayment(rendida.data, { paymentId: cuota1Payment.id, reason: "Billete falso" }, ctx(owner));
    if (!voided.ok) throw new Error(voided.error);
    expect(voided.data.commissions.find((c) => c.operationId === ezequiel.id)?.status).toBe("pending");
  });

  it("solo el dueño anula", () => {
    const payment = data.payments[0];
    if (!payment) throw new Error();
    expect(voidPayment(data, { paymentId: payment.id, reason: "x" }, ctx(lucas)).ok).toBe(false);
  });

  it("confirmar la transferencia de Jorge la pasa a rendida", () => {
    const transfer = data.payments.find((p) => p.reconciliationStatus === "pending_owner_verification");
    if (!transfer) throw new Error();
    const result = confirmOwnerTransfer(data, { paymentId: transfer.id }, ctx(owner));
    expect(result.ok && result.payment.reconciliationStatus).toBe("reconciled");
  });

  it("vender descuenta stock y no deja vender sin stock", () => {
    const moto = data.products.find((p) => p.name.startsWith("Moto"));
    const plan = data.plans.find((p) => p.productId === moto?.id);
    if (!moto || !plan) throw new Error();
    const sale = createSale(
      data,
      { customerId: SEED_IDS.sofia, productId: moto.id, planId: plan.id, sellerId: null, downPaymentMethod: "cash" },
      ctx(lucas),
    );
    if (!sale.ok) throw new Error(sale.error);
    expect(sale.data.products.find((p) => p.id === moto.id)?.stock).toBe(0);
    // La entrega se cobró y quedó en mano de Lucas.
    expect(sale.downPayment?.payment.amountCents).toBe(toCents(300_000));
    const again = createSale(
      sale.data,
      { customerId: SEED_IDS.maria, productId: moto.id, planId: plan.id, sellerId: null, downPaymentMethod: "cash" },
      ctx(lucas),
    );
    expect(again.ok).toBe(false);
  });

  it("aprobar el préstamo de Sofía lo activa y crea la comisión", () => {
    const sofia = op(data, SEED_IDS.sofia, "pending_approval");
    const result = approveLoan(data, { operationId: sofia.id }, ctx(owner));
    if (!result.ok) throw new Error(result.error);
    expect(result.operation.status).toBe("active");
    expect(result.data.commissions.find((c) => c.operationId === sofia.id)?.amountCents).toBe(toCents(45_000));
    expect(approveLoan(data, { operationId: sofia.id }, ctx(lucas)).ok).toBe(false);
  });
});
