/**
 * Datos de ejemplo para la reunión. Todas las fechas son relativas a "hoy" (T), así
 * "la Cuota 5 vence en 2 días" sigue siendo cierto el día que se abra la demo.
 *
 * Los escenarios se arman ejecutando los MISMOS comandos de negocio que usa la app
 * (vender, cobrar, rendir, aprobar), en orden cronológico. Así los datos son coherentes
 * por construcción: lo que se ve en pantalla salió de las reglas reales.
 */
import { BRAND_SETTINGS } from "@/config/brand";
import { buildInstallmentSchedule } from "@/lib/business-rules";
import { addDays, addMonths, dayKey, dayKeyToIso } from "@/lib/dates";
import { toCents } from "@/lib/money";
import {
  approveLoan,
  createLoan,
  createProduct,
  createSale,
  handoverCash,
  reevaluateCommissions,
  registerPayment,
  type CommandResult,
} from "@/store/commands";
import { DEMO_DATA_VERSION, type Actor, type CommandContext, type DemoData } from "@/store/demo-data";
import type { Customer, DayKey, Operation, PaymentMethod, TeamMember } from "@/types/domain";

export const SEED_IDS = {
  owner: "team-napo",
  lucas: "team-lucas",
  matias: "team-matias",
  raul: "cus-raul",
  maria: "cus-maria",
  ezequiel: "cus-ezequiel",
  sofia: "cus-sofia",
  graciela: "cus-graciela",
  carlos: "cus-carlos",
  jorge: "cus-jorge",
  norma: "cus-norma",
} as const;

export const SEED_CERTIFICATE_CODE = "NAPO-8K4M-29PQ";
/** Último recibo emitido en los datos de ejemplo: el próximo es REC-000142. */
const LAST_SEED_RECEIPT = 141;

const TEAM: TeamMember[] = [
  {
    id: SEED_IDS.owner,
    role: "owner",
    firstName: "Napo",
    lastName: "",
    email: "napo@napocreditos.com.ar",
    demoPassword: "napo2026",
    phone: "5492323000000",
    active: true,
  },
  {
    id: SEED_IDS.lucas,
    role: "seller",
    firstName: "Lucas",
    lastName: "Benítez",
    email: "lucas@napocreditos.com.ar",
    demoPassword: "lucas2026",
    phone: "5492323518840",
    active: true,
  },
  {
    id: SEED_IDS.matias,
    role: "seller",
    firstName: "Matías",
    lastName: "Duarte",
    email: "matias@napocreditos.com.ar",
    demoPassword: "matias2026",
    phone: "5492323604127",
    active: true,
  },
];

function customer(
  id: string,
  firstName: string,
  lastName: string,
  dni: string,
  phone: string,
  pin: string,
  createdDay: DayKey,
  notes: string | null = null,
): Customer {
  return {
    id,
    firstName,
    lastName,
    dni,
    phone,
    address: null,
    pin,
    notes,
    createdById: SEED_IDS.owner,
    createdAt: dayKeyToIso(createdDay, 10),
  };
}

/** Generador determinista (mulberry32) para que la demo sea siempre igual. */
function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildSeed(now: Date = new Date()): DemoData {
  const T = dayKey(now);
  const random = seededRandom(20261202);
  let idCounter = 0;
  const newId = () => `seed-${(idCounter += 1).toString(36)}`;

  const owner: Actor = { id: SEED_IDS.owner, role: "owner" };
  const lucas: Actor = { id: SEED_IDS.lucas, role: "seller" };
  const matias: Actor = { id: SEED_IDS.matias, role: "seller" };
  const at = (day: DayKey, hour: number, actor: Actor, minute = 0): CommandContext => ({
    now: new Date(dayKeyToIso(day, hour, minute)),
    actor,
    newId,
    random,
  });

  let data: DemoData = {
    seededAt: T,
    dirty: false,
    brand: structuredClone(BRAND_SETTINGS),
    team: TEAM,
    customers: [
      customer(SEED_IDS.raul, "Raúl", "Fernández", "16420412", "5492323412412", "482913", addMonths(T, -8), "Jubilado. Prefiere que le escriban por WhatsApp."),
      customer(SEED_IDS.maria, "María", "Gómez", "34891205", "5492323415587", "739204", addDays(T, -16)),
      customer(SEED_IDS.ezequiel, "Ezequiel", "Sosa", "39112840", "5492323437710", "205817", addDays(T, -8)),
      customer(SEED_IDS.sofia, "Sofía", "Morales", "41550920", "5492323449032", "918346", addDays(T, -1)),
      customer(SEED_IDS.graciela, "Graciela", "Ruiz", "14882391", "5492323421168", "650172", addDays(T, -29), "Jubilada. Cobra el día 5."),
      customer(SEED_IDS.carlos, "Carlos", "Romero", "30455128", "5492323458803", "384950", addMonths(T, -2)),
      customer(SEED_IDS.jorge, "Jorge", "Pereyra", "27660314", "5492323462291", "571628", addDays(T, -32)),
      customer(SEED_IDS.norma, "Norma", "Castillo", "12904557", "5492323470054", "296401", addDays(T, -43), "Jubilada."),
    ],
    products: [],
    plans: [],
    stockMovements: [],
    operations: [],
    installments: [],
    payments: [],
    allocations: [],
    handovers: [],
    commissions: [],
    certificates: [],
    counters: { receipt: 0, handover: 6, operation: 36 },
  };

  function apply<T extends object>(result: CommandResult<T>): Extract<CommandResult<T>, { ok: true }> {
    if (!result.ok) throw new Error(`Seed inválido: ${result.error}`);
    data = result.data;
    return result as Extract<CommandResult<T>, { ok: true }>;
  }

  // --- Catálogo (stock inicial = stock actual + unidades vendidas en el seed) -------------
  const catalogDay = addMonths(T, -9);
  const iphone = apply(
    createProduct(
      data,
      {
        name: "iPhone 14 128GB Midnight",
        category: "celular",
        currency: "USD",
        identifierLabel: "IMEI",
        identifier: "354829104920112",
        costCents: toCents(520),
        imageDataUrl: null,
        description: "Equipo liberado, batería al 100%. Con caja y cargador.",
        active: true,
        initialStock: 4,
        plans: [
          { downPaymentCents: 0, installmentsCount: 6, totalCents: toCents(780), frequency: "weekly" },
          { downPaymentCents: 0, installmentsCount: 10, totalCents: toCents(850), frequency: "weekly" },
        ],
      },
      at(catalogDay, 10, owner),
    ),
  ).product;
  apply(
    createProduct(
      data,
      {
        name: "Moto Keller 110cc Base 0km",
        category: "vehiculo",
        currency: "ARS",
        identifierLabel: "Patente",
        identifier: "A198KLR",
        costCents: toCents(1_150_000),
        imageDataUrl: null,
        description: "0 km con papeles al día. Casco de regalo.",
        active: true,
        initialStock: 1,
        plans: [
          {
            downPaymentCents: toCents(300_000),
            installmentsCount: 12,
            totalCents: toCents(300_000 + 12 * 165_000),
            frequency: "monthly",
          },
        ],
      },
      at(catalogDay, 10, owner, 5),
    ),
  );
  const fridge = apply(
    createProduct(
      data,
      {
        name: "Heladera Samsung No Frost 380L",
        category: "electrodomestico",
        currency: "ARS",
        identifierLabel: "Nº de serie",
        identifier: "SAM-NF-88421",
        costCents: toCents(720_000),
        imageDataUrl: null,
        description: "Nueva en caja, garantía oficial 1 año.",
        active: true,
        initialStock: 3,
        plans: [{ downPaymentCents: 0, installmentsCount: 8, totalCents: toCents(8 * 145_000), frequency: "biweekly" }],
      },
      at(catalogDay, 10, owner, 10),
    ),
  ).product;
  const tv = apply(
    createProduct(
      data,
      {
        name: 'Smart TV 55" 4K UHD',
        category: "electrodomestico",
        currency: "ARS",
        identifierLabel: "Nº de serie",
        identifier: "TV55-2026-991",
        costCents: toCents(480_000),
        imageDataUrl: null,
        description: "Android TV, control por voz. Soporte de pared incluido.",
        active: true,
        initialStock: 6,
        plans: [{ downPaymentCents: 0, installmentsCount: 6, totalCents: toCents(6 * 130_000), frequency: "monthly" }],
      },
      at(catalogDay, 10, owner, 15),
    ),
  ).product;
  const planOf = (productId: string, index = 0) => {
    const plan = data.plans.filter((p) => p.productId === productId)[index];
    if (!plan) throw new Error("Seed: falta plan");
    return plan;
  };

  const pay = (
    operationId: string,
    pesos: number,
    method: PaymentMethod,
    ctx: CommandContext,
    reference: string | null = null,
  ) =>
    apply(
      registerPayment(
        data,
        { operationId, amountCents: toCents(pesos), lateFeeCents: 0, method, reference, note: null },
        ctx,
      ),
    );
  const rendir = (collectorId: string, day: DayKey, hour = 19) =>
    apply(handoverCash(data, { collectorId }, at(day, hour, owner)));
  const installmentsOf = (operationId: string) =>
    data.installments.filter((i) => i.operationId === operationId).sort((a, b) => a.number - b.number);

  // --- Raúl: Smart TV saldado hace un mes (con Certificado de Libre de Deuda) -------------
  const raulTvStart = addMonths(T, -7);
  const raulTv = apply(
    createSale(
      data,
      { customerId: SEED_IDS.raul, productId: tv.id, planId: planOf(tv.id).id, sellerId: null, downPaymentMethod: "cash" },
      at(raulTvStart, 11, lucas),
    ),
  ).operation;

  // --- Raúl: Heladera en 6 cuotas mensuales de $120.000 (plan de esa época). Cuota 5 vence en T+2.
  const raulFridgeFirstDue = addMonths(addDays(T, 2), -4);
  const raulFridgeStart = addMonths(raulFridgeFirstDue, -1);
  const raulFridgeId = newId();
  {
    const ctx = at(raulFridgeStart, 12, lucas);
    const schedule = buildInstallmentSchedule({
      operationId: raulFridgeId,
      totalCents: toCents(720_000),
      downPaymentCents: 0,
      installmentsCount: 6,
      frequency: "monthly",
      startDate: raulFridgeStart,
      firstDueDate: raulFridgeFirstDue,
      newId,
    });
    if (!schedule.ok) throw new Error(schedule.error);
    data.counters.operation += 1;
    const operation: Operation = {
      id: raulFridgeId,
      code: `OP-${String(data.counters.operation).padStart(4, "0")}`,
      type: "sale",
      status: "active",
      customerId: SEED_IDS.raul,
      sellerId: SEED_IDS.lucas,
      currency: "ARS",
      productId: fridge.id,
      planId: null,
      itemName: fridge.name,
      itemIdentifierLabel: "Nº de serie",
      itemIdentifier: "SAM-NF-77310",
      principalCents: 0,
      downPaymentCents: 0,
      totalCents: toCents(720_000),
      installmentsCount: 6,
      frequency: "monthly",
      commissionCents: toCents(120_000),
      createdById: SEED_IDS.lucas,
      createdAt: ctx.now.toISOString(),
      approvedById: SEED_IDS.lucas,
      approvedAt: ctx.now.toISOString(),
      rejectedReason: null,
      completedAt: null,
      notes: null,
    };
    data = {
      ...data,
      operations: [...data.operations, operation],
      installments: [...data.installments, ...schedule.installments],
      commissions: [
        ...data.commissions,
        {
          id: newId(),
          operationId: raulFridgeId,
          sellerId: SEED_IDS.lucas,
          currency: "ARS",
          amountCents: toCents(120_000),
          status: "pending",
          eligibleAt: null,
          paidAt: null,
          overrideReason: null,
          overriddenById: null,
          createdAt: ctx.now.toISOString(),
        },
      ],
    };
  }

  // Línea de tiempo vieja de Raúl (en orden cronológico).
  type Step = { day: DayKey; run: () => void };
  const steps: Step[] = [];
  installmentsOf(raulTv.id).forEach((installment) => {
    steps.push({
      day: installment.dueDate,
      run: () => {
        if (installment.number === 1) {
          pay(raulTv.id, 130_000, "cash", at(installment.dueDate, 10, lucas));
          rendir(SEED_IDS.lucas, installment.dueDate, 18);
        } else {
          pay(raulTv.id, 130_000, "transfer_owner", at(installment.dueDate, 10, owner));
        }
      },
    });
  });
  installmentsOf(raulFridgeId)
    .filter((i) => i.number <= 4)
    .forEach((installment) => {
      steps.push({
        day: installment.dueDate,
        run: () => {
          if (installment.number === 1) {
            pay(raulFridgeId, 120_000, "cash", at(installment.dueDate, 11, lucas));
            rendir(SEED_IDS.lucas, installment.dueDate, 18, );
          } else {
            pay(raulFridgeId, 120_000, "cash", at(installment.dueDate, 11, owner));
          }
        },
      });
    });
  steps.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0)).forEach((step) => step.run());

  // --- Carlos: Smart TV por Lucas. Cuota 1 pagada en el local hace 2 días. -------------
  const carlosFirstDue = addDays(T, -2);
  const carlosTv = apply(
    createSale(
      data,
      { customerId: SEED_IDS.carlos, productId: tv.id, planId: planOf(tv.id).id, sellerId: null, downPaymentMethod: "cash" },
      at(addMonths(carlosFirstDue, -1), 17, lucas),
    ),
  ).operation;

  // --- Norma: préstamo de $100.000 a devolver $150.000 en 10 semanales (Matías) --------
  const normaStart = addDays(T, -42);
  const norma = apply(
    createLoan(
      data,
      {
        customerId: SEED_IDS.norma,
        currency: "ARS",
        principalCents: toCents(100_000),
        totalCents: toCents(150_000),
        installmentsCount: 10,
        frequency: "weekly",
        sellerId: null,
      },
      at(normaStart, 10, matias),
    ),
  ).operation;
  apply(approveLoan(data, { operationId: norma.id }, at(normaStart, 13, owner)));

  // --- Graciela: préstamo de $180.000 a devolver $270.000 en 6 semanales (Lucas) -------
  const gracielaStart = addDays(T, -28);
  const graciela = apply(
    createLoan(
      data,
      {
        customerId: SEED_IDS.graciela,
        currency: "ARS",
        principalCents: toCents(180_000),
        totalCents: toCents(270_000),
        installmentsCount: 6,
        frequency: "weekly",
        sellerId: null,
      },
      at(gracielaStart, 9, lucas),
    ),
  ).operation;
  apply(approveLoan(data, { operationId: graciela.id }, at(gracielaStart, 12, owner)));

  // --- Jorge: Heladera por Matías, 8 quincenales de $145.000 ---------------------------
  const jorge = apply(
    createSale(
      data,
      { customerId: SEED_IDS.jorge, productId: fridge.id, planId: planOf(fridge.id).id, sellerId: null, downPaymentMethod: "cash" },
      at(addDays(T, -31), 16, matias),
    ),
  ).operation;

  // --- María: iPhone en USD (6 semanales de USD 130) por Lucas --------------------------
  const maria = apply(
    createSale(
      data,
      { customerId: SEED_IDS.maria, productId: iphone.id, planId: planOf(iphone.id).id, sellerId: null, downPaymentMethod: "cash" },
      at(addDays(T, -15), 18, lucas),
    ),
  ).operation;

  // --- Ezequiel: préstamo de $200.000 a devolver $300.000 en 6 semanales (Lucas) --------
  const ezequielStart = addDays(T, -7);
  const ezequiel = apply(
    createLoan(
      data,
      {
        customerId: SEED_IDS.ezequiel,
        currency: "ARS",
        principalCents: toCents(200_000),
        totalCents: toCents(300_000),
        installmentsCount: 6,
        frequency: "weekly",
        sellerId: null,
      },
      at(ezequielStart, 10, lucas),
    ),
  ).operation;

  // Línea de tiempo reciente (cronológica).
  pay(norma.id, 15_000, "cash", at(addDays(T, -35), 10, matias));
  pay(norma.id, 15_000, "cash", at(addDays(T, -28), 10, matias));
  pay(graciela.id, 45_000, "cash", at(addDays(T, -21), 10, lucas));
  pay(norma.id, 15_000, "cash", at(addDays(T, -21), 11, matias));
  rendir(SEED_IDS.lucas, addDays(T, -20));
  pay(jorge.id, 145_000, "cash", at(addDays(T, -16), 15, matias));
  pay(graciela.id, 45_000, "cash", at(addDays(T, -14), 10, lucas));
  pay(norma.id, 15_000, "cash", at(addDays(T, -14), 11, matias));
  rendir(SEED_IDS.matias, addDays(T, -14));
  pay(maria.id, 130, "cash", at(addDays(T, -8), 17, lucas));
  apply(approveLoan(data, { operationId: ezequiel.id }, at(ezequielStart, 12, owner)));
  pay(graciela.id, 45_000, "cash", at(addDays(T, -7), 10, lucas));
  pay(norma.id, 15_000, "cash", at(addDays(T, -7), 11, matias));
  rendir(SEED_IDS.lucas, addDays(T, -7));
  pay(carlosTv.id, 130_000, "transfer_owner", at(carlosFirstDue, 12, owner));
  // Ayer: María paga una parte de la Cuota 2 (USD 50 de 130) y Jorge transfiere $60.000 al dueño.
  pay(maria.id, 50, "cash", at(addDays(T, -1), 18, lucas));
  pay(jorge.id, 60_000, "transfer_owner", at(addDays(T, -1), 20, matias), "#MP-884120");
  // Hoy: Lucas junta $185.000 (Ezequiel, Graciela y Carlos) sin rendir todavía.
  const morning = (hour: number, minute = 0) => {
    const ctx = at(T, hour, lucas, minute);
    // Nunca después de "ahora": si la demo se abre temprano, los cobros quedan a las 00:xx.
    return ctx.now > now ? { ...ctx, now: new Date(now.getTime() - (12 - hour) * 60_000) } : ctx;
  };
  pay(ezequiel.id, 50_000, "cash", morning(9, 40));
  pay(graciela.id, 45_000, "cash", morning(10, 15));
  pay(carlosTv.id, 90_000, "transfer_collector", morning(11, 5));

  // --- Sofía: pide un préstamo de $150.000 (a devolver $225.000 en 5 semanales) --------
  apply(
    createLoan(
      data,
      {
        customerId: SEED_IDS.sofia,
        currency: "ARS",
        principalCents: toCents(150_000),
        totalCents: toCents(225_000),
        installmentsCount: 5,
        frequency: "weekly",
        sellerId: null,
        notes: "Lo necesita para arreglar el techo. Trabaja en el frigorífico hace 6 años.",
      },
      morning(8, 30),
    ),
  );

  // --- Cierre del seed ---------------------------------------------------------------
  data = reevaluateCommissions(data, now).data;

  // Comisiones ya liquidadas en el pasado.
  const liquidated = new Set([raulTv.id, raulFridgeId, norma.id]);
  data.commissions = data.commissions.map((c) =>
    liquidated.has(c.operationId) && c.status === "eligible"
      ? { ...c, status: "paid", paidAt: c.eligibleAt }
      : c,
  );

  // Certificado del Smart TV de Raúl con el código conocido (para verificar en vivo).
  data.certificates = data.certificates.map((c) =>
    c.operationId === raulTv.id ? { ...c, code: SEED_CERTIFICATE_CODE } : c,
  );

  // Numeración de recibos realista: el último del seed es REC-000141.
  const offset = LAST_SEED_RECEIPT - data.payments.length;
  data.payments = data.payments.map((p, index) => ({
    ...p,
    receiptNumber: `REC-${String(offset + index + 1).padStart(6, "0")}`,
  }));
  data.counters = { ...data.counters, receipt: LAST_SEED_RECEIPT };

  return { ...data, seededAt: T, dirty: false };
}

export { DEMO_DATA_VERSION };
