import { describe, expect, it } from "vitest";
import {
  allocatePaymentFIFO,
  buildInstallmentSchedule,
  computeLateFee,
  describeAllocation,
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
      "Saldaste Cuota 2 y adelantaste $ 25.000 de Cuota 3",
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
  const settings: LateFeeSettings = { enabled: true, mode: "percent", percentBps: 500, fixedCents: { ARS: $(5_000), USD: $(5) } };

  it("cobra 5% por semana o fracción sobre lo que falta", () => {
    expect(weeksLate(1)).toBe(1);
    expect(weeksLate(8)).toBe(2);
    // María: le faltan USD 80, vencida hace 1 día → USD 4.
    const maria = computeLateFee([inst(2, 130, 50, "2026-12-01")], settings, "USD", "2026-12-02");
    expect(maria.totalCents).toBe($(4));
    // 9 días → 2 semanas → USD 8.
    expect(computeLateFee([inst(2, 130, 50, "2026-11-23")], settings, "USD", "2026-12-02").totalCents).toBe($(8));
  });
  it("no cobra nada si está desactivado o no hay atraso", () => {
    expect(computeLateFee([inst(2, 130, 0, "2026-11-01")], { ...settings, enabled: false }, "ARS", "2026-12-02").totalCents).toBe(0);
    expect(computeLateFee([inst(2, 130, 0, "2026-12-02")], settings, "ARS", "2026-12-02").totalCents).toBe(0);
  });
  it("monto fijo por semana", () => {
    expect(
      computeLateFee([inst(2, 50_000, 0, "2026-11-20")], { ...settings, mode: "fixed" }, "ARS", "2026-12-02").totalCents,
    ).toBe($(10_000));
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
  const allocation: PaymentAllocation = { id: "a", paymentId: "p", installmentId: "i1", installmentNumber: 1, amountCents: $(50_000) };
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
    expect(result.reason).toBe("Cuota 1 pagada al 100%, pero falta rendir $ 50.000 de Lucas.");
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
    expect(result).toEqual({ status: "pending", reason: "Cuota 1 con pago parcial: faltan $ 30.000." });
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
