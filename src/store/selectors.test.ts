import { describe, expect, it } from "vitest";
import { buildSeed, SEED_CERTIFICATE_CODE, SEED_IDS } from "@/data/mock-seed";
import { dayKey } from "@/lib/dates";
import { toCents } from "@/lib/money";
import { registerPayment, voidPayment } from "@/store/commands";
import type { Actor, CommandContext } from "@/store/demo-data";
import {
  certificateByCode,
  customerNextInstallment,
  estimatedProfit,
  operationProfitCents,
  ownerCatalog,
  ownerInbox,
  receiptView,
  sellerCatalog,
} from "@/store/selectors";

const NOW = new Date("2026-12-02T15:00:00.000Z");
const TODAY = dayKey(NOW);
const owner: Actor = { id: SEED_IDS.owner, role: "owner" };
const lucas: Actor = { id: SEED_IDS.lucas, role: "seller" };
let n = 0;
const ctx = (actor: Actor): CommandContext => ({ now: NOW, actor, newId: () => `s-${(n += 1)}`, random: () => 0.42 });

describe("vistas", () => {
  const data = buildSeed(NOW);

  it("el catálogo del vendedor no trae el costo en ningún lado", () => {
    const catalog = sellerCatalog(data);
    expect(catalog).toHaveLength(4);
    expect(JSON.stringify(catalog)).not.toContain("costCents");
    // El del dueño sí.
    expect(ownerCatalog(data).every((item) => typeof item.product.costCents === "number")).toBe(true);
  });

  it("la ganancia de una venta usa el costo de cuando se vendió; la de un préstamo, la plata entregada", () => {
    const ezequiel = data.operations.find((o) => o.customerId === SEED_IDS.ezequiel);
    const raulFridge = data.operations.find((o) => o.customerId === SEED_IDS.raul && o.status === "active");
    if (!ezequiel || !raulFridge) throw new Error();
    expect(operationProfitCents(ezequiel)).toBe(toCents(100_000));
    expect(operationProfitCents(raulFridge)).toBe(toCents(180_000));
    const profit = estimatedProfit(data);
    expect(profit.ARS).toBeGreaterThan(0);
    expect(profit.USD).toBe(toCents(780 - 520));
  });

  it("la bandeja del dueño tiene la transferencia de Matías y el préstamo de Sofía", () => {
    const inbox = ownerInbox(data, TODAY);
    expect(inbox.count).toBe(2);
    expect(inbox.transfers[0]?.collector?.firstName).toBe("Matías");
    expect(inbox.transfers[0]?.customer?.firstName).toBe("Jorge");
    expect(inbox.loans[0]?.customer?.firstName).toBe("Sofía");
  });

  it("la próxima cuota de Raúl es la 5 de la heladera, por $ 120.000", () => {
    const next = customerNextInstallment(data, SEED_IDS.raul, TODAY);
    expect(next?.installment.number).toBe(5);
    expect(next?.owedCents).toBe(toCents(120_000));
    expect(next?.status).toBe("pending");
  });

  it("verificación pública: válido con DNI enmascarado, revocado después de anular, y código inexistente", () => {
    const valid = certificateByCode(data, ` ${SEED_CERTIFICATE_CODE.toLowerCase()} `);
    expect(valid?.certificate.status).toBe("valid");
    expect(valid?.holderName).toBe("Raúl Fernández");
    expect(valid?.dniMasked).toBe("**.***.412");
    expect(valid?.operation?.itemName).toBe('Smart TV 55" 4K UHD');
    expect(certificateByCode(data, "NAPO-0000-0000")).toBeNull();

    const lastTvPayment = data.payments
      .filter((p) => p.operationId === valid?.operation?.id)
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))[0];
    if (!lastTvPayment) throw new Error();
    const voided = voidPayment(data, { paymentId: lastTvPayment.id, reason: "Transferencia rechazada" }, ctx(owner));
    if (!voided.ok) throw new Error(voided.error);
    const revoked = certificateByCode(voided.data, SEED_CERTIFICATE_CODE);
    expect(revoked?.certificate.status).toBe("revoked");
    expect(revoked?.certificate.revokeReason).toContain("Transferencia rechazada");
  });

  it("el recibo dice lo mismo aunque después se sigan pagando cuotas", () => {
    const maria = data.operations.find((o) => o.customerId === SEED_IDS.maria);
    if (!maria) throw new Error();
    const first = registerPayment(
      data,
      {
        operationId: maria.id,
        amountCents: toCents(100),
        lateFeeCents: 0,
        lateFeeSuggestedCents: toCents(4),
        method: "cash",
        reference: null,
        note: null,
      },
      ctx(lucas),
    );
    if (!first.ok) throw new Error(first.error);
    const expected = {
      description: "Completaste Cuota 2 y adelantaste USD 20 de Cuota 3",
      totalCents: toCents(100),
      forgivenCents: toCents(4),
      outstandingAfterCents: toCents(500),
      completed: false,
    };
    expect(receiptView(first.data, first.outcome.payment.id)).toMatchObject(expected);

    const rest = registerPayment(
      first.data,
      { operationId: maria.id, amountCents: toCents(500), lateFeeCents: 0, method: "cash", reference: null, note: null },
      ctx(lucas),
    );
    if (!rest.ok) throw new Error(rest.error);
    expect(receiptView(rest.data, first.outcome.payment.id)).toMatchObject(expected);
    const last = receiptView(rest.data, rest.outcome.payment.id);
    expect(last?.completed).toBe(true);
    expect(last?.certificate?.code).toBe(rest.outcome.certificate?.code);
    expect(receiptView(rest.data, "no-existe")).toBeNull();
  });
});
