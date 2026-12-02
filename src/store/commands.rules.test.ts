/**
 * Reglas que tienen que cumplirse en el comando, no en la pantalla:
 * quién puede qué, y qué queda registrado.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { buildSeed, SEED_IDS } from "@/data/mock-seed";
import { toCents } from "@/lib/money";
import { pendingLateFee } from "@/lib/business-rules";
import { dayKey } from "@/lib/dates";
import {
  adjustStock,
  approveLoan,
  confirmOwnerTransfer,
  createProduct,
  createLoan,
  createSale,
  handoverCash,
  overrideCommission,
  payCommission,
  registerPayment,
  rejectLoan,
  resetCustomerPin,
  updateBrandSettings,
  updateCommissionAmount,
  updateProduct,
  voidPayment,
} from "@/store/commands";
import type { Actor, CommandContext, DemoData } from "@/store/demo-data";
import { installmentsOf, moneyInHandByCollector } from "@/store/selectors";

const NOW = new Date("2026-12-02T15:00:00.000Z"); // 12:00 en Buenos Aires
const owner: Actor = { id: SEED_IDS.owner, role: "owner" };
const lucas: Actor = { id: SEED_IDS.lucas, role: "seller" };
let n = 0;
const ctx = (actor: Actor): CommandContext => ({
  now: NOW,
  actor,
  newId: () => `r-${(n += 1)}`,
  random: () => 0.42,
});

function op(data: DemoData, customerId: string, status = "active") {
  const found = data.operations.find((o) => o.customerId === customerId && o.status === status);
  if (!found) throw new Error(`No hay operación ${status} de ${customerId}`);
  return found;
}

describe("reglas que no dependen de la pantalla", () => {
  let data: DemoData;
  beforeEach(() => {
    data = buildSeed(NOW);
  });

  const loanInput = (commissionCents?: number) => ({
    customerId: SEED_IDS.maria,
    currency: "ARS" as const,
    principalCents: toCents(100_000),
    totalCents: toCents(150_000),
    installmentsCount: 5,
    frequency: "weekly" as const,
    sellerId: SEED_IDS.lucas,
    commissionCents,
  });

  it("un vendedor no puede fijarse su propia comisión; el dueño sí puede cambiarla", () => {
    const bySeller = createLoan(data, loanInput(toCents(999_999)), ctx(lucas));
    if (!bySeller.ok) throw new Error(bySeller.error);
    expect(bySeller.operation.commissionCents).toBe(toCents(30_000)); // la Cuota 1
    expect(bySeller.operation.status).toBe("pending_approval");

    const byOwner = createLoan(data, loanInput(toCents(20_000)), ctx(owner));
    if (!byOwner.ok) throw new Error(byOwner.error);
    expect(byOwner.operation.commissionCents).toBe(toCents(20_000));
    expect(byOwner.data.commissions.find((c) => c.operationId === byOwner.operation.id)?.amountCents).toBe(
      toCents(20_000),
    );
  });

  it("el dueño puede ajustar la comisión al aprobar un préstamo", () => {
    const sofia = op(data, SEED_IDS.sofia, "pending_approval");
    const result = approveLoan(data, { operationId: sofia.id, commissionCents: toCents(30_000) }, ctx(owner));
    if (!result.ok) throw new Error(result.error);
    expect(result.data.commissions.find((c) => c.operationId === sofia.id)?.amountCents).toBe(toCents(30_000));
  });

  it("el dueño corrige una comisión pendiente pero no una ya liquidada", () => {
    const ezequiel = op(data, SEED_IDS.ezequiel);
    const commission = data.commissions.find((c) => c.operationId === ezequiel.id);
    if (!commission) throw new Error();
    const input = { commissionId: commission.id, amountCents: toCents(40_000) };
    expect(updateCommissionAmount(data, input, ctx(lucas)).ok).toBe(false);
    const changed = updateCommissionAmount(data, input, ctx(owner));
    if (!changed.ok) throw new Error(changed.error);
    expect(changed.commission.amountCents).toBe(toCents(40_000));
    expect(changed.data.operations.find((o) => o.id === ezequiel.id)?.commissionCents).toBe(toCents(40_000));

    const paid = data.commissions.find((c) => c.status === "paid");
    if (!paid) throw new Error("El seed debería tener una comisión liquidada");
    expect(updateCommissionAmount(data, { commissionId: paid.id, amountCents: toCents(1) }, ctx(owner)).ok).toBe(false);
  });

  it("liquidar exige que la comisión esté habilitada; habilitar a mano exige motivo", () => {
    const ezequiel = op(data, SEED_IDS.ezequiel);
    const commission = data.commissions.find((c) => c.operationId === ezequiel.id);
    if (!commission) throw new Error();
    expect(payCommission(data, { commissionId: commission.id }, ctx(owner)).ok).toBe(false);
    expect(overrideCommission(data, { commissionId: commission.id, reason: "  " }, ctx(owner)).ok).toBe(false);
    expect(overrideCommission(data, { commissionId: commission.id, reason: "Lo conozco" }, ctx(lucas)).ok).toBe(false);
    const overridden = overrideCommission(data, { commissionId: commission.id, reason: "Me la rinde mañana" }, ctx(owner));
    if (!overridden.ok) throw new Error(overridden.error);
    expect(overridden.commission).toMatchObject({
      status: "eligible",
      overrideReason: "Me la rinde mañana",
      overriddenById: SEED_IDS.owner,
    });
    const paid = payCommission(overridden.data, { commissionId: commission.id }, ctx(owner));
    expect(paid.ok && paid.commission.status).toBe("paid");
  });

  it("el recargo perdonado queda registrado en el pago", () => {
    const maria = op(data, SEED_IDS.maria);
    const forgiven = registerPayment(
      data,
      {
        operationId: maria.id,
        amountCents: toCents(80),
        lateFeeCents: 0,
        lateFeeSuggestedCents: toCents(4),
        method: "cash",
        reference: null,
        note: null,
      },
      ctx(lucas),
    );
    if (!forgiven.ok) throw new Error(forgiven.error);
    expect(forgiven.outcome.payment).toMatchObject({ lateFeeCents: 0, lateFeeSuggestedCents: toCents(4) });
    // Lo perdonado no entra en la plata en mano de Lucas.
    const hand = moneyInHandByCollector(forgiven.data).find((r) => r.collectorId === SEED_IDS.lucas);
    expect(hand?.total.USD).toBe(toCents(50 + 80));
  });

  it("el pago guarda la foto para el recibo: saldo posterior y qué cuotas saldó", () => {
    const maria = op(data, SEED_IDS.maria);
    const payment = (amount: number, from: DemoData) => {
      const result = registerPayment(
        from,
        { operationId: maria.id, amountCents: toCents(amount), lateFeeCents: 0, method: "cash", reference: null, note: null },
        ctx(lucas),
      );
      if (!result.ok) throw new Error(result.error);
      return result;
    };
    const paid = payment(100, data);
    expect(paid.outcome.payment.outstandingAfterCents).toBe(toCents(780 - 130 - 50 - 100));
    const rows = paid.data.allocations.filter((a) => a.paymentId === paid.outcome.payment.id);
    expect(rows.map((a) => [a.installmentNumber, a.amountCents, a.settled])).toEqual([
      [2, toCents(80), true],
      [3, toCents(20), false],
    ]);
    // Un pago posterior no cambia lo que dice el recibo anterior.
    const later = payment(110, paid.data);
    expect(
      later.data.allocations.filter((a) => a.paymentId === paid.outcome.payment.id).map((a) => a.settled),
    ).toEqual([true, false]);
    expect(later.data.payments.find((p) => p.id === paid.outcome.payment.id)?.outstandingAfterCents).toBe(toCents(500));
  });

  it("los tres medios de pago caen donde corresponde", () => {
    const ezequiel = op(data, SEED_IDS.ezequiel);
    const pay = (method: "cash" | "transfer_collector" | "transfer_owner", actor: Actor) => {
      const result = registerPayment(
        data,
        { operationId: ezequiel.id, amountCents: toCents(10_000), lateFeeCents: 0, method, reference: null, note: null },
        ctx(actor),
      );
      if (!result.ok) throw new Error(result.error);
      return result;
    };
    const before = toCents(185_000);
    const hand = (d: DemoData) => moneyInHandByCollector(d).find((r) => r.collectorId === SEED_IDS.lucas)?.total.ARS;

    expect(pay("cash", lucas).outcome.payment.reconciliationStatus).toBe("unreconciled");
    expect(hand(pay("cash", lucas).data)).toBe(before + toCents(10_000));
    expect(pay("transfer_collector", lucas).outcome.payment.reconciliationStatus).toBe("unreconciled");
    expect(hand(pay("transfer_collector", lucas).data)).toBe(before + toCents(10_000));
    expect(pay("transfer_owner", lucas).outcome.payment.reconciliationStatus).toBe("pending_owner_verification");
    expect(hand(pay("transfer_owner", lucas).data)).toBe(before);
    // Lo que cobra el dueño nace rendido y no suma a la plata en mano de nadie.
    for (const method of ["cash", "transfer_collector", "transfer_owner"] as const) {
      expect(pay(method, owner).outcome.payment.reconciliationStatus).toBe("reconciled");
      expect(hand(pay(method, owner).data)).toBe(before);
    }
  });

  it("rendir la caja deja a Lucas en cero en las dos monedas", () => {
    const result = handoverCash(data, { collectorId: SEED_IDS.lucas }, ctx(owner));
    if (!result.ok) throw new Error(result.error);
    expect(result.handover.totals).toEqual({
      ARS: { cashCents: toCents(95_000), transferCents: toCents(90_000) },
      USD: { cashCents: toCents(50), transferCents: 0 },
    });
    expect(moneyInHandByCollector(result.data).some((r) => r.collectorId === SEED_IDS.lucas)).toBe(false);
    const locked = result.data.payments.filter((p) => result.handover.paymentIds.includes(p.id));
    expect(locked.every((p) => p.handoverId === result.handover.id && p.reconciliationStatus === "reconciled")).toBe(true);
    // Un vendedor no puede rendirse a sí mismo, y no se rinde dos veces.
    expect(handoverCash(data, { collectorId: SEED_IDS.lucas }, ctx(lucas)).ok).toBe(false);
    expect(handoverCash(result.data, { collectorId: SEED_IDS.lucas }, ctx(owner)).ok).toBe(false);
  });

  it("solo el dueño arma un plan a medida; el identificador de la unidad queda en la operación", () => {
    const iphone = data.products.find((p) => p.name.startsWith("iPhone"));
    const plan = data.plans.find((p) => p.productId === iphone?.id);
    if (!iphone || !plan) throw new Error();
    const custom = { downPaymentCents: 0, installmentsCount: 4, totalCents: toCents(800), frequency: "weekly" as const };
    const base = { customerId: SEED_IDS.sofia, productId: iphone.id, sellerId: null, downPaymentMethod: "cash" as const };

    expect(createSale(data, { ...base, planId: null, customPlan: custom }, ctx(lucas)).ok).toBe(false);
    const sale = createSale(
      data,
      { ...base, planId: null, customPlan: custom, itemIdentifier: " 990001112223334 " },
      ctx(owner),
    );
    if (!sale.ok) throw new Error(sale.error);
    expect(sale.operation).toMatchObject({
      itemIdentifier: "990001112223334",
      itemIdentifierLabel: "IMEI",
      itemCostCents: toCents(520),
      planId: null,
      installmentsCount: 4,
      totalCents: toCents(800),
    });
    const fromCatalog = createSale(data, { ...base, planId: plan.id }, ctx(lucas));
    if (!fromCatalog.ok) throw new Error(fromCatalog.error);
    expect(fromCatalog.operation).toMatchObject({ itemIdentifier: "354829104920112", planId: plan.id });
    expect(createSale(data, { ...base, planId: null }, ctx(owner)).ok).toBe(false);
  });

  it("no se le cambia la moneda a un producto que ya se vendió", () => {
    const iphone = data.products.find((p) => p.name.startsWith("iPhone"));
    if (!iphone) throw new Error();
    const plans = data.plans.filter((p) => p.productId === iphone.id);
    expect(updateProduct(data, { ...iphone, plans, currency: "ARS" }, ctx(owner)).ok).toBe(false);
    expect(updateProduct(data, { ...iphone, plans, name: "iPhone 14 128GB Azul" }, ctx(owner)).ok).toBe(true);
  });

  it("solo el dueño cambia el código de acceso de un cliente", () => {
    expect(resetCustomerPin(data, { customerId: SEED_IDS.raul }, ctx(lucas)).ok).toBe(false);
    const reset = resetCustomerPin(data, { customerId: SEED_IDS.raul }, ctx(owner));
    if (!reset.ok) throw new Error(reset.error);
    expect(reset.customer.pin).not.toBe(data.customers.find((c) => c.id === SEED_IDS.raul)?.pin);
  });

  it("rechazar un préstamo lo cierra sin comisión; no se puede cobrar un préstamo sin aprobar", () => {
    const sofia = op(data, SEED_IDS.sofia, "pending_approval");
    const cobro = registerPayment(
      data,
      { operationId: sofia.id, amountCents: toCents(45_000), lateFeeCents: 0, method: "cash", reference: null, note: null },
      ctx(lucas),
    );
    expect(cobro.ok).toBe(false);
    expect(rejectLoan(data, { operationId: sofia.id, reason: "" }, ctx(lucas)).ok).toBe(false);
    const rejected = rejectLoan(data, { operationId: sofia.id, reason: "" }, ctx(owner));
    if (!rejected.ok) throw new Error(rejected.error);
    expect(rejected.operation.status).toBe("rejected");
    expect(rejected.data.commissions.some((c) => c.operationId === sofia.id)).toBe(false);
  });

  it("el prefijo del certificado sale de la marca", () => {
    const rebranded = updateBrandSettings(data, { certificatePrefix: "ACME" }, ctx(owner));
    if (!rebranded.ok) throw new Error(rebranded.error);
    const ezequiel = op(rebranded.data, SEED_IDS.ezequiel);
    const paid = registerPayment(
      rebranded.data,
      { operationId: ezequiel.id, amountCents: toCents(250_000), lateFeeCents: 0, method: "cash", reference: null, note: null },
      ctx(owner),
    );
    if (!paid.ok) throw new Error(paid.error);
    expect(paid.outcome.certificate?.code).toMatch(/^ACME-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
  });
});

describe("lo que solo puede hacer el dueño y lo que no se repite", () => {
  let data: DemoData;
  beforeEach(() => {
    data = buildSeed(NOW);
  });

  it("productos, stock, transferencias y configuración son solo del dueño", () => {
    const product = data.products[0]!;
    const input = {
      name: product.name,
      category: product.category,
      currency: product.currency,
      identifierLabel: product.identifierLabel,
      identifier: product.identifier,
      costCents: product.costCents,
      imageDataUrl: null,
      description: null,
      active: true,
      plans: data.plans.filter((p) => p.productId === product.id),
    };
    expect(createProduct(data, { ...input, initialStock: 1 }, ctx(lucas)).ok).toBe(false);
    expect(updateProduct(data, { ...input, id: product.id }, ctx(lucas)).ok).toBe(false);
    expect(adjustStock(data, { productId: product.id, delta: 1, note: null }, ctx(lucas)).ok).toBe(false);
    expect(updateBrandSettings(data, { transferAlias: "OTRO.ALIAS" }, ctx(lucas)).ok).toBe(false);

    const waiting = data.payments.find((p) => p.reconciliationStatus === "pending_owner_verification")!;
    expect(confirmOwnerTransfer(data, { paymentId: waiting.id }, ctx(lucas)).ok).toBe(false);
    const confirmed = confirmOwnerTransfer(data, { paymentId: waiting.id }, ctx(owner));
    expect(confirmed.ok && confirmed.payment.reconciliationStatus).toBe("reconciled");
  });

  it("rendir la caja no se lleva las transferencias que esperan al dueño", () => {
    const waiting = data.payments.find((p) => p.reconciliationStatus === "pending_owner_verification")!;
    const result = handoverCash(data, { collectorId: waiting.collectedById }, ctx(owner));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.handover.paymentIds).not.toContain(waiting.id);
    expect(result.data.payments.find((p) => p.id === waiting.id)?.reconciliationStatus).toBe("pending_owner_verification");
  });

  it("anular exige motivo y un pago no se anula dos veces", () => {
    const payment = data.payments.find((p) => p.status === "valid")!;
    expect(voidPayment(data, { paymentId: payment.id, reason: "   " }, ctx(owner)).ok).toBe(false);
    const voided = voidPayment(data, { paymentId: payment.id, reason: "Se cargó dos veces" }, ctx(owner));
    expect(voided.ok).toBe(true);
    if (!voided.ok) return;
    expect(voidPayment(voided.data, { paymentId: payment.id, reason: "Otra vez" }, ctx(owner)).ok).toBe(false);
  });

  it("el recargo por atraso no se cobra dos veces si la cuota vencida se paga en partes", () => {
    const today = dayKey(NOW);
    const maria = op(data, SEED_IDS.maria);
    const before = pendingLateFee(installmentsOf(data, maria.id), data.payments, data.brand.lateFee, maria.currency, today);
    expect(before.totalCents).toBeGreaterThan(0);

    const paid = registerPayment(
      data,
      {
        operationId: maria.id,
        amountCents: toCents(10),
        lateFeeCents: before.totalCents,
        lateFeeSuggestedCents: before.totalCents,
        method: "cash",
        reference: null,
        note: null,
      },
      ctx(lucas),
    );
    expect(paid.ok).toBe(true);
    if (!paid.ok) return;
    const after = pendingLateFee(installmentsOf(paid.data, maria.id), paid.data.payments, paid.data.brand.lateFee, maria.currency, today);
    expect(after.alreadyChargedCents).toBe(before.totalCents);
    expect(after.totalCents).toBe(0);

    // Si el recargo se perdonó, no hay nada cobrado: sigue sugerido en el próximo pago.
    const forgiven = registerPayment(
      data,
      { operationId: maria.id, amountCents: toCents(10), lateFeeCents: 0, lateFeeSuggestedCents: before.totalCents, method: "cash", reference: null, note: null },
      ctx(lucas),
    );
    expect(forgiven.ok).toBe(true);
    if (!forgiven.ok) return;
    expect(pendingLateFee(installmentsOf(forgiven.data, maria.id), forgiven.data.payments, forgiven.data.brand.lateFee, maria.currency, today).totalCents).toBeGreaterThan(0);
  });
});
