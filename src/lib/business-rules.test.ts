import { describe, expect, it } from "vitest";
import {
  allocatePaymentFIFO,
  buildInstallmentSchedule,
  computeLateFee,
  describeAllocation,
  describeLateFeeRule,
  evaluateCommission,
  getInstallmentStatus,
  splitInstallments,
  weeksLate,
} from "@/lib/business-rules";
import { maskDni } from "@/lib/codes";
import { addMonths, dueLabel } from "@/lib/dates";
import { formatMoney, formatMoneyInput, parseMoneyInput } from "@/lib/money";
import type { Commission, Installment, LateFeeSettings, Operation, Payment, PaymentAllocation } from "@/types/domain";

const $ = (pesos: number) => pesos * 100;

function inst(number: number, amount: number, paid: number, dueDate: string): Installment {
  return { id: `i${number}`, operationId: "op", number, dueDate, amountCents: $(amount), paidCents: $(paid) };
}

describe("formatMoney", () => {
  it("formatea pesos sin decimales si es redondo", () => {
    expect(formatMoney($(1_200_000), "ARS")).toBe("$ 1.200.000");
    expect(formatMoney(120_000_050, "ARS")).toBe("$ 1.200.000,50");
    expect(formatMoney(0, "ARS")).toBe("$ 0");
  });
  it("formatea dólares con prefijo USD", () => {
    expect(formatMoney($(500), "USD")).toBe("USD 500");
    expect(formatMoney($(1_250), "USD")).toBe("USD 1.250");
  });
  it("rechaza importes que no son centavos enteros", () => {
    expect(() => formatMoney(10.5, "ARS")).toThrow();
  });
  it("lee montos escritos a mano", () => {
    expect(parseMoneyInput("45.000")).toBe($(45_000));
    expect(parseMoneyInput("$ 1.250,5")).toBe(125_050);
    expect(parseMoneyInput("")).toBeNull();
    expect(formatMoneyInput("45000")).toBe("45.000");
  });
});

describe("cronograma", () => {
  it("manda el resto de la división a la última cuota", () => {
    expect(splitInstallments($(100_000), 3)).toEqual([3_333_333, 3_333_333, 3_333_334]);
  });
  it("arma la entrega como Cuota 0 y respeta el total exacto", () => {
    let n = 0;
    const result = buildInstallmentSchedule({
      operationId: "op",
      totalCents: $(2_280_000),
      downPaymentCents: $(300_000),
      installmentsCount: 12,
      frequency: "monthly",
      startDate: "2026-01-31",
      newId: () => `x${(n += 1)}`,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.installments[0]).toMatchObject({ number: 0, amountCents: $(300_000), dueDate: "2026-01-31" });
    expect(result.installments[1]).toMatchObject({ number: 1, amountCents: $(165_000), dueDate: "2026-02-28" });
    expect(result.installments[2]?.dueDate).toBe("2026-03-31");
    expect(result.installments.reduce((s, i) => s + i.amountCents, 0)).toBe($(2_280_000));
  });
  it("quincenal es cada 15 días", () => {
    const result = buildInstallmentSchedule({
      operationId: "op",
      totalCents: $(290_000),
      downPaymentCents: 0,
      installmentsCount: 2,
      frequency: "biweekly",
      startDate: "2026-12-01",
      newId: () => "x",
    });
    expect(result.ok && result.installments.map((i) => i.dueDate)).toEqual(["2026-12-16", "2026-12-31"]);
  });
  it("acepta vencimientos puestos a mano, uno por cuota", () => {
    const base = {
      operationId: "op",
      totalCents: $(300_000),
      downPaymentCents: 0,
      installmentsCount: 3,
      frequency: "monthly" as const,
      startDate: "2026-12-01",
      newId: () => "x",
    };
    const manual = buildInstallmentSchedule({ ...base, dueDates: ["2026-12-10", "2027-01-05", "2027-02-20"] });
    expect(manual.ok && manual.installments.map((i) => i.dueDate)).toEqual(["2026-12-10", "2027-01-05", "2027-02-20"]);
    expect(buildInstallmentSchedule({ ...base, dueDates: ["2026-12-10"] }).ok).toBe(false);
  });
  it("mensual se queda en el último día si el mes es más corto", () => {
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
  });
});

describe("imputación FIFO", () => {
  const installments = [
    inst(1, 50_000, 50_000, "2026-11-01"),
    inst(2, 50_000, 35_000, "2026-11-08"),
    inst(3, 35_000, 0, "2026-11-15"),
    inst(4, 50_000, 0, "2026-11-22"),
  ];

  it("caso del prompt: debe $15.000 + $35.000 y paga $40.000", () => {
    const result = allocatePaymentFIFO(installments, $(40_000));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.allocations).toHaveLength(2);
    expect(result.allocations[0]).toMatchObject({ installmentNumber: 2, amountCents: $(15_000), settles: true });
    expect(result.allocations[1]).toMatchObject({ installmentNumber: 3, amountCents: $(25_000), settles: false });
    expect(result.outstandingAfterCents).toBe($(10_000 + 50_000));
  });

  it("no deja pagar más que el saldo total", () => {
    const result = allocatePaymentFIFO(installments, $(100_001));
    expect(result.ok).toBe(false);
  });

  it("rechaza montos en cero", () => {
    expect(allocatePaymentFIFO(installments, 0).ok).toBe(false);
  });

  it("describe la imputación en criollo", () => {
    const result = allocatePaymentFIFO(installments, $(40_000));
    if (!result.ok) throw new Error();
    expect(describeAllocation(result.allocations, "ARS", "2026-11-10")).toBe(
      "Completaste Cuota 2 y adelantaste $ 25.000 de Cuota 3",
    );
  });
});

describe("estado de cuotas", () => {
  it("prioriza pagada > vencida > parcial > pendiente", () => {
    expect(getInstallmentStatus(inst(1, 100, 100, "2026-01-01"), "2026-12-01")).toBe("paid");
    expect(getInstallmentStatus(inst(1, 100, 50, "2026-11-30"), "2026-12-01")).toBe("overdue");
    expect(getInstallmentStatus(inst(1, 100, 50, "2026-12-05"), "2026-12-01")).toBe("partial");
    expect(getInstallmentStatus(inst(1, 100, 0, "2026-12-01"), "2026-12-01")).toBe("pending");
  });
  it("arma frases de vencimiento humanas", () => {
    expect(dueLabel("2026-12-02", "2026-12-02")).toBe("Vence hoy");
    expect(dueLabel("2026-12-04", "2026-12-02")).toBe("Vence este viernes 4 de diciembre");
    expect(dueLabel("2026-12-01", "2026-12-02")).toBe("Venció ayer");
  });
});

describe("recargo por atraso", () => {
  const once: LateFeeSettings = {
    enabled: true,
    mode: "percent",
    per: "once",
    percentBps: 500,
    fixedCents: { ARS: $(5_000), USD: $(5) },
  };
  const weekly: LateFeeSettings = { ...once, per: "week" };

  it("regla por defecto: 5% una sola vez sobre lo que falta, sin importar los días", () => {
    // María: le faltan USD 80, vencida hace 1 día → USD 4.
    expect(computeLateFee([inst(2, 130, 50, "2026-12-01")], once, "USD", "2026-12-02").totalCents).toBe($(4));
    // 9 días tarde: sigue siendo USD 4.
    expect(computeLateFee([inst(2, 130, 50, "2026-11-23")], once, "USD", "2026-12-02").totalCents).toBe($(4));
    expect(describeLateFeeRule(once, "USD")).toBe("5% una sola vez");
  });
  it("regla opcional: 5% por semana o fracción", () => {
    expect(weeksLate(1)).toBe(1);
    expect(weeksLate(8)).toBe(2);
    expect(computeLateFee([inst(2, 130, 50, "2026-12-01")], weekly, "USD", "2026-12-02").totalCents).toBe($(4));
    // 9 días → 2 semanas → USD 8.
    expect(computeLateFee([inst(2, 130, 50, "2026-11-23")], weekly, "USD", "2026-12-02").totalCents).toBe($(8));
    expect(describeLateFeeRule(weekly, "USD")).toBe("5% por semana de atraso");
  });
  it("suma el recargo de cada cuota vencida y deja afuera la entrega inicial", () => {
    const fee = computeLateFee(
      [inst(0, 300_000, 0, "2026-11-01"), inst(1, 100_000, 0, "2026-11-10"), inst(2, 100_000, 40_000, "2026-11-25")],
      once,
      "ARS",
      "2026-12-02",
    );
    expect(fee.lines.map((l) => [l.installmentNumber, l.feeCents])).toEqual([
      [1, $(5_000)],
      [2, $(3_000)],
    ]);
    expect(fee.totalCents).toBe($(8_000));
  });
  it("no cobra nada si está desactivado o no hay atraso", () => {
    expect(computeLateFee([inst(2, 130, 0, "2026-11-01")], { ...once, enabled: false }, "ARS", "2026-12-02").totalCents).toBe(0);
    expect(computeLateFee([inst(2, 130, 0, "2026-12-02")], once, "ARS", "2026-12-02").totalCents).toBe(0);
    expect(describeLateFeeRule({ ...once, enabled: false }, "ARS")).toBe("Sin recargo por atraso");
  });
  it("monto fijo: una vez o por semana", () => {
    const fixed: LateFeeSettings = { ...once, mode: "fixed" };
    expect(computeLateFee([inst(2, 50_000, 0, "2026-11-20")], fixed, "ARS", "2026-12-02").totalCents).toBe($(5_000));
    expect(
      computeLateFee([inst(2, 50_000, 0, "2026-11-20")], { ...fixed, per: "week" }, "ARS", "2026-12-02").totalCents,
    ).toBe($(10_000));
    expect(describeLateFeeRule(fixed, "ARS")).toBe("$ 5.000 una sola vez");
  });
});

describe("comisiones antifraude", () => {
  const operation = { id: "op", status: "active", currency: "ARS" } as Operation;
  const commission: Commission = {
    id: "c",
    operationId: "op",
    sellerId: "lucas",
    currency: "ARS",
    amountCents: $(50_000),
    status: "pending",
    eligibleAt: null,
    paidAt: null,
    overrideReason: null,
    overriddenById: null,
    createdAt: "",
  };
  const payment = (status: Payment["reconciliationStatus"]): Payment =>
    ({ id: "p", status: "valid", reconciliationStatus: status, collectedById: "lucas" }) as Payment;
  const allocation: PaymentAllocation = { id: "a", paymentId: "p", installmentId: "i1", installmentNumber: 1, amountCents: $(50_000), settled: true };
  const nameOf = () => "Lucas";

  it("queda pendiente si la Cuota 1 está pagada pero sin rendir", () => {
    const result = evaluateCommission({
      commission,
      operation,
      installments: [inst(1, 50_000, 50_000, "2026-12-02")],
      allocations: [allocation],
      payments: [payment("unreconciled")],
      nameOf,
    });
    expect(result.status).toBe("pending");
    expect(result.reason).toBe("Cuota 1 paga completa, pero falta rendir $ 50.000 de Lucas.");
  });
  it("se habilita cuando la Cuota 1 está pagada y rendida", () => {
    const result = evaluateCommission({
      commission,
      operation,
      installments: [inst(1, 50_000, 50_000, "2026-12-02")],
      allocations: [allocation],
      payments: [payment("reconciled")],
      nameOf,
    });
    expect(result.status).toBe("eligible");
  });
  it("queda pendiente con pago parcial", () => {
    const result = evaluateCommission({
      commission,
      operation,
      installments: [inst(1, 50_000, 20_000, "2026-12-02")],
      allocations: [],
      payments: [],
      nameOf,
    });
    expect(result).toEqual({ status: "pending", reason: "De la Cuota 1 se pagó una parte: faltan $ 30.000." });
  });
  it("una transferencia al dueño sin confirmar también frena la comisión", () => {
    const result = evaluateCommission({
      commission,
      operation,
      installments: [inst(1, 50_000, 50_000, "2026-12-02")],
      allocations: [allocation],
      payments: [payment("pending_owner_verification")],
      nameOf,
    });
    expect(result.status).toBe("pending");
  });
});

describe("DNI", () => {
  it("enmascara dejando los últimos 3 dígitos", () => {
    expect(maskDni("16420412")).toBe("**.***.412");
    expect(maskDni("1234567")).toBe("*.***.567");
  });
});
