/**
 * Los escenarios de la reunión, número por número, tal como los pide el brief.
 * Si alguno de estos tests falla, la demo ya no muestra lo que se prometió.
 */
import { describe, expect, it } from "vitest";
import { BRAND_SETTINGS } from "@/config/brand";
import { buildSeed, SEED_CERTIFICATE_CODE, SEED_IDS } from "@/data/mock-seed";
import { computeLateFee, getInstallmentStatus, planInstallmentCents } from "@/lib/business-rules";
import { addDays, dayKey, isoToDayKey } from "@/lib/dates";
import { toCents } from "@/lib/money";
import type { DemoData } from "@/store/demo-data";
import { installmentsOf, moneyInHandByCollector, pendingOwnerTransfers } from "@/store/selectors";

const NOW = new Date("2026-12-02T15:00:00.000Z"); // 12:00 en Buenos Aires
const TODAY = dayKey(NOW);

function operationOf(data: DemoData, customerId: string, status: string) {
  const found = data.operations.filter((o) => o.customerId === customerId && o.status === status);
  if (found.length !== 1) throw new Error(`Esperaba 1 operación ${status} de ${customerId}, hay ${found.length}`);
  return found[0]!;
}

describe("escenarios del brief", () => {
  const data = buildSeed(NOW);
  const product = (prefix: string) => {
    const found = data.products.find((p) => p.name.startsWith(prefix));
    if (!found) throw new Error(`Falta el producto ${prefix}`);
    return { ...found, plans: data.plans.filter((plan) => plan.productId === found.id) };
  };

  it("marca: nombre, alias, lugar y recargo sugerido del 5% (opcional)", () => {
    expect(data.brand.brandName).toBe("NAPO CRÉDITOS");
    expect(data.brand.tagline).toBe("COMPRA • VENTA • FINANCIACIÓN");
    expect(data.brand.slogan).toBe("TU PRÓXIMA COMPRA, MÁS CERCA");
    expect(data.brand.transferAlias).toBe("NAPO.CREDITOS.LUJAN");
    expect(data.brand.location).toBe("Luján, Buenos Aires");
    expect(data.brand.lateFee).toMatchObject({ enabled: true, mode: "percent", per: "once", percentBps: 500 });
    expect(data.brand).toEqual(BRAND_SETTINGS);
  });

  it("cobradores: Lucas Benítez y Matías Duarte", () => {
    const sellers = data.team.filter((m) => m.role === "seller").map((m) => `${m.firstName} ${m.lastName}`);
    expect(sellers).toEqual(["Lucas Benítez", "Matías Duarte"]);
    expect(data.team.filter((m) => m.role === "owner")).toHaveLength(1);
  });

  it("catálogo: iPhone 14 en USD con 2 planes semanales y stock 3", () => {
    const iphone = product("iPhone 14 128GB Midnight");
    expect(iphone).toMatchObject({
      currency: "USD",
      identifierLabel: "IMEI",
      identifier: "354829104920112",
      costCents: toCents(520),
      stock: 3,
    });
    expect(iphone.plans.map((p) => [p.installmentsCount, planInstallmentCents(p), p.frequency, p.downPaymentCents])).toEqual([
      [6, toCents(130), "weekly", 0],
      [10, toCents(85), "weekly", 0],
    ]);
  });

  it("catálogo: Moto Keller con entrega de $ 300.000 + 12 de $ 165.000 mensuales, stock 1", () => {
    const moto = product("Moto Keller 110cc Base 0km");
    expect(moto).toMatchObject({ currency: "ARS", identifier: "A198KLR", costCents: toCents(1_150_000), stock: 1 });
    expect(moto.plans).toHaveLength(1);
    expect(moto.plans[0]).toMatchObject({
      downPaymentCents: toCents(300_000),
      installmentsCount: 12,
      frequency: "monthly",
      totalCents: toCents(300_000 + 12 * 165_000),
    });
    expect(planInstallmentCents(moto.plans[0]!)).toBe(toCents(165_000));
  });

  it("catálogo: Heladera Samsung 8 de $ 145.000 quincenales, stock 2", () => {
    const fridge = product("Heladera Samsung No Frost 380L");
    expect(fridge).toMatchObject({ currency: "ARS", identifier: "SAM-NF-88421", costCents: toCents(720_000), stock: 2 });
    expect(fridge.plans).toHaveLength(1);
    expect(fridge.plans[0]).toMatchObject({ installmentsCount: 8, frequency: "biweekly", downPaymentCents: 0 });
    expect(planInstallmentCents(fridge.plans[0]!)).toBe(toCents(145_000));
  });

  it('catálogo: Smart TV 55" 6 de $ 130.000 mensuales, stock 4', () => {
    const tv = product('Smart TV 55" 4K UHD');
    expect(tv).toMatchObject({ currency: "ARS", identifier: "TV55-2026-991", costCents: toCents(480_000), stock: 4 });
    expect(tv.plans).toHaveLength(1);
    expect(tv.plans[0]).toMatchObject({ installmentsCount: 6, frequency: "monthly", downPaymentCents: 0 });
    expect(planInstallmentCents(tv.plans[0]!)).toBe(toCents(130_000));
  });

  it("cada venta del seed dejó su movimiento de stock y la foto del identificador", () => {
    const sales = data.operations.filter((o) => o.type === "sale");
    expect(sales).toHaveLength(5);
    for (const sale of sales) {
      expect(data.stockMovements.filter((m) => m.operationId === sale.id && m.delta === -1)).toHaveLength(1);
      expect(sale.itemIdentifier).toBeTruthy();
      expect(sale.itemCostCents).not.toBeNull();
    }
    for (const p of data.products) {
      const delta = data.stockMovements.filter((m) => m.productId === p.id).reduce((sum, m) => sum + m.delta, 0);
      expect(delta).toBe(p.stock);
    }
  });

  it("Raúl (DNI 16420412): heladera 6 de $ 120.000, 4 pagas, la Cuota 5 vence en 2 días", () => {
    const raul = data.customers.find((c) => c.id === SEED_IDS.raul);
    expect(raul).toMatchObject({ firstName: "Raúl", lastName: "Fernández", dni: "16420412" });
    const fridge = operationOf(data, SEED_IDS.raul, "active");
    expect(fridge.itemName).toBe("Heladera Samsung No Frost 380L");
    expect(fridge).toMatchObject({ currency: "ARS", installmentsCount: 6, totalCents: toCents(720_000), type: "sale" });
    const installments = installmentsOf(data, fridge.id);
    expect(installments.map((i) => i.amountCents)).toEqual(Array(6).fill(toCents(120_000)));
    expect(installments.map((i) => getInstallmentStatus(i, TODAY))).toEqual([
      "paid",
      "paid",
      "paid",
      "paid",
      "pending",
      "pending",
    ]);
    expect(installments[4]?.dueDate).toBe(addDays(TODAY, 2));
    // La ganancia de esa venta no da $ 0: se guardó el costo de cuando se vendió.
    expect(fridge.totalCents - (fridge.itemCostCents ?? 0)).toBeGreaterThan(0);
  });

  it("Raúl: Smart TV 6/6 pagas con certificado NAPO-8K4M-29PQ vigente", () => {
    const tv = operationOf(data, SEED_IDS.raul, "completed");
    expect(tv.itemName).toBe('Smart TV 55" 4K UHD');
    const installments = installmentsOf(data, tv.id);
    expect(installments).toHaveLength(6);
    expect(installments.every((i) => i.paidCents === i.amountCents)).toBe(true);
    const certificate = data.certificates.filter((c) => c.operationId === tv.id);
    expect(certificate).toHaveLength(1);
    expect(certificate[0]).toMatchObject({ code: SEED_CERTIFICATE_CODE, status: "valid", customerId: SEED_IDS.raul });
    expect(SEED_CERTIFICATE_CODE).toBe("NAPO-8K4M-29PQ");
  });

  it("María (DNI 34891205): iPhone 6 de USD 130; Cuota 1 paga y rendida; Cuota 2 vencida con USD 50 pagos y USD 80 pendientes", () => {
    expect(data.customers.find((c) => c.id === SEED_IDS.maria)).toMatchObject({ lastName: "Gómez", dni: "34891205" });
    const iphone = operationOf(data, SEED_IDS.maria, "active");
    expect(iphone).toMatchObject({ currency: "USD", installmentsCount: 6, totalCents: toCents(780) });
    expect(iphone.itemName).toBe("iPhone 14 128GB Midnight");
    const [first, second] = installmentsOf(data, iphone.id);
    expect(first).toMatchObject({ amountCents: toCents(130), paidCents: toCents(130) });
    const firstPayments = data.allocations
      .filter((a) => a.installmentId === first?.id)
      .map((a) => data.payments.find((p) => p.id === a.paymentId));
    expect(firstPayments.every((p) => p?.status === "valid" && p.reconciliationStatus === "reconciled")).toBe(true);
    expect(second).toMatchObject({ amountCents: toCents(130), paidCents: toCents(50) });
    expect(getInstallmentStatus(second!, TODAY)).toBe("overdue");
    // Recargo sugerido para probar el interruptor en vivo: 5% de USD 80 = USD 4.
    expect(computeLateFee(installmentsOf(data, iphone.id), data.brand.lateFee, "USD", TODAY).totalCents).toBe(toCents(4));
  });

  it("Ezequiel (DNI 39112840): préstamo de $ 200.000 a devolver $ 300.000 en 6 de $ 50.000 semanales, vendido por Lucas", () => {
    expect(data.customers.find((c) => c.id === SEED_IDS.ezequiel)).toMatchObject({ lastName: "Sosa", dni: "39112840" });
    const loan = operationOf(data, SEED_IDS.ezequiel, "active");
    expect(loan).toMatchObject({
      type: "loan",
      currency: "ARS",
      principalCents: toCents(200_000),
      totalCents: toCents(300_000),
      installmentsCount: 6,
      frequency: "weekly",
      sellerId: SEED_IDS.lucas,
    });
    const installments = installmentsOf(data, loan.id);
    expect(installments.map((i) => i.amountCents)).toEqual(Array(6).fill(toCents(50_000)));
    // Lucas cobró el 100% de la Cuota 1 en efectivo y todavía no la rindió.
    expect(installments[0]?.paidCents).toBe(toCents(50_000));
    const payments = data.payments.filter((p) => p.operationId === loan.id);
    expect(payments).toHaveLength(1);
    expect(payments[0]).toMatchObject({
      amountCents: toCents(50_000),
      method: "cash",
      collectedById: SEED_IDS.lucas,
      reconciliationStatus: "unreconciled",
      status: "valid",
    });
    // Por eso su comisión de $ 50.000 sigue pendiente.
    const commission = data.commissions.filter((c) => c.operationId === loan.id);
    expect(commission).toHaveLength(1);
    expect(commission[0]).toMatchObject({ sellerId: SEED_IDS.lucas, amountCents: toCents(50_000), status: "pending" });
  });

  it("Lucas tiene exactamente $ 185.000 y USD 50 en mano, todo sin rendir", () => {
    const hand = moneyInHandByCollector(data).find((row) => row.collectorId === SEED_IDS.lucas);
    expect(hand?.total).toEqual({ ARS: toCents(185_000), USD: toCents(50) });
    expect(hand?.payments.every((p) => p.reconciliationStatus === "unreconciled")).toBe(true);
  });

  it("Sofía (DNI 41550920): préstamo de $ 150.000 → $ 225.000 en 5 de $ 45.000 semanales, esperando a Napo", () => {
    expect(data.customers.find((c) => c.id === SEED_IDS.sofia)).toMatchObject({ lastName: "Morales", dni: "41550920" });
    const loan = operationOf(data, SEED_IDS.sofia, "pending_approval");
    expect(loan).toMatchObject({
      type: "loan",
      principalCents: toCents(150_000),
      totalCents: toCents(225_000),
      installmentsCount: 5,
      frequency: "weekly",
      createdById: SEED_IDS.lucas,
      sellerId: SEED_IDS.lucas,
      commissionCents: toCents(45_000),
    });
    expect(installmentsOf(data, loan.id).map((i) => i.amountCents)).toEqual(Array(5).fill(toCents(45_000)));
    expect(data.operations.filter((o) => o.status === "pending_approval")).toHaveLength(1);
  });

  it("hay una sola transferencia directa al dueño por confirmar: $ 60.000 de Matías, ref. #MP-884120", () => {
    const pending = pendingOwnerTransfers(data);
    expect(pending).toHaveLength(1);
    expect(pending[0]).toMatchObject({
      amountCents: toCents(60_000),
      currency: "ARS",
      method: "transfer_owner",
      reference: "#MP-884120",
      collectedById: SEED_IDS.matias,
      reconciliationStatus: "pending_owner_verification",
    });
    // No cuenta como plata en mano de Matías.
    const matias = moneyInHandByCollector(data).find((row) => row.collectorId === SEED_IDS.matias);
    expect(matias?.payments.some((p) => p.id === pending[0]?.id) ?? false).toBe(false);
  });

  it("los recibos están numerados en orden cronológico y terminan en REC-000141", () => {
    const numbers = data.payments.map((p) => Number(p.receiptNumber.replace("REC-", "")));
    expect(numbers).toEqual([...numbers].sort((a, b) => a - b));
    expect(numbers.at(-1)).toBe(141);
    const dates = data.payments.map((p) => p.createdAt);
    expect(dates).toEqual([...dates].sort());
    expect(data.counters.receipt).toBe(141);
  });

  it("ningún pago del seed queda fechado en el futuro", () => {
    expect(data.payments.every((p) => new Date(p.createdAt) <= NOW)).toBe(true);
  });
});

describe("los escenarios no dependen del día ni de la hora en que se abre la demo", () => {
  // Fechas donde sumar y restar meses "se come" días (31/01, 30/06, fin de febrero) y horas incómodas.
  const moments = [
    "2027-01-29T15:00:00.000Z",
    "2027-01-30T15:00:00.000Z",
    "2026-12-29T15:00:00.000Z",
    "2027-06-28T15:00:00.000Z",
    "2027-08-29T03:10:00.000Z", // 00:10 en Buenos Aires
    "2027-03-29T11:30:00.000Z", // 08:30 en Buenos Aires
    "2028-02-27T22:00:00.000Z",
  ];

  for (const iso of moments) {
    it(`abierta el ${iso}`, () => {
      const now = new Date(iso);
      const today = dayKey(now);
      const data = buildSeed(now);

      const fridge = operationOf(data, SEED_IDS.raul, "active");
      const fridgeInstallments = installmentsOf(data, fridge.id);
      expect(fridgeInstallments[4]?.dueDate).toBe(addDays(today, 2));
      expect(fridgeInstallments.filter((i) => i.paidCents === i.amountCents)).toHaveLength(4);
      // Los vencimientos van en orden y ninguna cuota paga quedó vencida.
      const dues = fridgeInstallments.map((i) => i.dueDate);
      expect(dues).toEqual([...dues].sort());
      expect(new Set(dues).size).toBe(6);

      const maria = installmentsOf(data, operationOf(data, SEED_IDS.maria, "active").id);
      expect(getInstallmentStatus(maria[1]!, today)).toBe("overdue");
      expect(maria[1]?.paidCents).toBe(toCents(50));

      const hand = moneyInHandByCollector(data).find((row) => row.collectorId === SEED_IDS.lucas);
      expect(hand?.total).toEqual({ ARS: toCents(185_000), USD: toCents(50) });

      expect(data.products.map((p) => p.stock)).toEqual([3, 1, 2, 4]);
      expect(pendingOwnerTransfers(data)).toHaveLength(1);
      expect(data.certificates.find((c) => c.code === SEED_CERTIFICATE_CODE)?.status).toBe("valid");
      expect(data.payments.every((p) => new Date(p.createdAt) <= now)).toBe(true);
      // Lo que Lucas cobró "hoy" no quedó fechado después de ahora ni hace más de un día.
      const lucasToday = hand?.payments.filter((p) => p.currency === "ARS") ?? [];
      expect(lucasToday.every((p) => isoToDayKey(p.createdAt) >= addDays(today, -1))).toBe(true);
    });
  }
});
