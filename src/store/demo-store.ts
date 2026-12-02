"use client";

/**
 * Store de la demo (Zustand + localStorage).
 *
 * Es solo una capa: toda la lógica vive en `commands.ts` (puros) y `selectors.ts`.
 * Cuando se conecte Supabase, cada acción de acá pasa a llamar una server action.
 */
import { useEffect, useState } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { buildSeed, SEED_IDS } from "@/data/mock-seed";
import { newId } from "@/lib/codes";
import { dayKey } from "@/lib/dates";
import type { DayKey, Role, Session } from "@/types/domain";
import * as commands from "./commands";
import type { CommandResult } from "./commands";
import { DEMO_DATA_VERSION, type Actor, type CommandContext, type DemoData } from "./demo-data";

/** Foto de los datos de antes de una acción de 1 toque, para ofrecer "Deshacer". */
interface UndoSnapshot {
  data: DemoData;
  at: number;
}

interface DemoState {
  data: DemoData;
  session: Session | null;
  hydrated: boolean;
  undo: UndoSnapshot | null;
  setHydrated: () => void;
  setData: (data: DemoData, undo?: UndoSnapshot | null) => void;
  setSession: (session: Session | null) => void;
  resetDemo: () => void;
}

export const useDemoStore = create<DemoState>()(
  persist(
    (set) => ({
      data: buildSeed(new Date()),
      session: null,
      hydrated: false,
      undo: null,
      setHydrated: () => set({ hydrated: true }),
      setData: (data, undo = null) => set({ data, undo }),
      setSession: (session) => set({ session, undo: null }),
      // Resetear guarda la foto anterior: un toque de más no borra lo que se estaba mostrando.
      resetDemo: () =>
        set((state) => ({ data: buildSeed(new Date()), undo: { data: state.data, at: Date.now() } })),
    }),
    {
      name: "napo-creditos-demo",
      version: DEMO_DATA_VERSION,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      partialize: (state) => ({ data: state.data, session: state.session }),
      // Versión vieja guardada en el celular → vuelve a los datos de ejemplo.
      migrate: () => ({ data: buildSeed(new Date()), session: null }),
      onRehydrateStorage: () => (state) => {
        // Si el almacenamiento del celular falla (modo privado, sin espacio), `state` llega vacío:
        // la app arranca igual con los datos de ejemplo en memoria en vez de quedarse cargando.
        if (!state) {
          useDemoStore.setState({ hydrated: true });
          return;
        }
        // Si nadie tocó nada y la demo se abre otro día, los datos se regeneran con fecha de hoy.
        const today = dayKey(new Date());
        if (!state.data.dirty && state.data.seededAt !== today) {
          state.setData(buildSeed(new Date()));
        }
        state.setHydrated();
      },
    },
  ),
);

// ---------------------------------------------------------------------------
// Hooks
// ---------------------------------------------------------------------------

export function useHydrated(): boolean {
  return useDemoStore((s) => s.hydrated);
}

export function useDemoData(): DemoData {
  return useDemoStore((s) => s.data);
}

export function useSession(): Session | null {
  return useDemoStore((s) => s.session);
}

export function useBrand() {
  return useDemoStore((s) => s.data.brand);
}

/** "Hoy" en Buenos Aires. Se actualiza al volver a la app (una PWA puede quedar abierta días). */
export function useToday(): DayKey {
  const [today, setToday] = useState(() => dayKey(new Date()));
  useEffect(() => {
    const refresh = () => setToday(dayKey(new Date()));
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  return today;
}

export function useCurrentMember() {
  const session = useSession();
  const team = useDemoStore((s) => s.data.team);
  return session && session.role !== "customer" ? team.find((m) => m.id === session.userId) : undefined;
}

export function useCurrentCustomer() {
  const session = useSession();
  const customers = useDemoStore((s) => s.data.customers);
  return session?.role === "customer" ? customers.find((c) => c.id === session.userId) : undefined;
}

/** El dueño de la financiera (para textos como "le debés a Napo"). */
export function useOwnerName(): string {
  return useDemoStore((s) => s.data.team.find((m) => m.role === "owner")?.firstName ?? "el dueño");
}

// ---------------------------------------------------------------------------
// Acciones
// ---------------------------------------------------------------------------

function currentActor(): Actor | null {
  const session = useDemoStore.getState().session;
  if (!session || session.role === "customer") return null;
  return { id: session.userId, role: session.role };
}

function context(actor: Actor): CommandContext {
  return { now: new Date(), actor, newId, random: Math.random };
}

type Command<I, T> = (data: DemoData, input: I, ctx: CommandContext) => CommandResult<T>;

function bind<I, T>(command: Command<I, T>, options: { undoable?: boolean } = {}) {
  return (input: I): CommandResult<T> => {
    const actor = currentActor();
    if (!actor) return { ok: false, error: "Tenés que entrar como dueño o vendedor." };
    const before = useDemoStore.getState().data;
    const result = command(before, input, context(actor));
    if (result.ok) {
      useDemoStore.getState().setData(result.data, options.undoable ? { data: before, at: Date.now() } : null);
    }
    return result;
  };
}

export const demoActions = {
  createProduct: bind(commands.createProduct),
  updateProduct: bind(commands.updateProduct),
  adjustStock: bind(commands.adjustStock),
  createCustomer: bind(commands.createCustomer),
  resetCustomerPin: bind(commands.resetCustomerPin),
  createSale: bind(commands.createSale),
  createLoan: bind(commands.createLoan),
  // Acciones de 1 toque de la bandeja del dueño: se pueden deshacer unos segundos.
  approveLoan: bind(commands.approveLoan, { undoable: true }),
  rejectLoan: bind(commands.rejectLoan, { undoable: true }),
  confirmOwnerTransfer: bind(commands.confirmOwnerTransfer, { undoable: true }),
  payCommission: bind(commands.payCommission, { undoable: true }),
  registerPayment: bind(commands.registerPayment),
  voidPayment: bind(commands.voidPayment),
  handoverCash: bind(commands.handoverCash),
  overrideCommission: bind(commands.overrideCommission),
  updateCommissionAmount: bind(commands.updateCommissionAmount),
  updateBrandSettings: bind(commands.updateBrandSettings),

  /** Ficha de la última acción que se puede deshacer (para que cada aviso deshaga solo la suya). */
  undoToken(): number | null {
    return useDemoStore.getState().undo?.at ?? null;
  },

  /**
   * Vuelve a la foto anterior a la última acción de 1 toque. Con `token`, solo si esa acción sigue
   * siendo la última: un aviso viejo no puede deshacer una acción más nueva. Devuelve false si no se pudo.
   */
  undo(token?: number | null): boolean {
    const { undo, setData } = useDemoStore.getState();
    if (!undo) return false;
    if (token !== undefined && undo.at !== token) return false;
    setData(undo.data, null);
    return true;
  },

  loginTeam(email: string, password: string): { ok: true; role: Role } | { ok: false; error: string } {
    const member = useDemoStore
      .getState()
      .data.team.find((m) => m.email.toLowerCase() === email.trim().toLowerCase());
    if (!member || member.demoPassword !== password) {
      return { ok: false, error: "El email o la contraseña no coinciden." };
    }
    useDemoStore.getState().setSession({ role: member.role, userId: member.id });
    return { ok: true, role: member.role };
  },

  loginCustomer(dni: string, pin: string): { ok: true } | { ok: false; error: string } {
    const digits = dni.replace(/\D/g, "");
    const customer = useDemoStore.getState().data.customers.find((c) => c.dni === digits);
    if (!customer || customer.pin !== pin) {
      return { ok: false, error: "El DNI o el código no coinciden. Probá de nuevo." };
    }
    useDemoStore.getState().setSession({ role: "customer", userId: customer.id });
    return { ok: true };
  },

  /** Selector de la barra de demo: cambia de perfil en 1 toque. */
  switchTo(persona: "owner" | "seller" | "customer"): string {
    const map: Record<typeof persona, { session: Session; home: string }> = {
      owner: { session: { role: "owner", userId: SEED_IDS.owner }, home: "/admin" },
      seller: { session: { role: "seller", userId: SEED_IDS.lucas }, home: "/vendedor" },
      customer: { session: { role: "customer", userId: SEED_IDS.raul }, home: "/cliente" },
    };
    useDemoStore.getState().setSession(map[persona].session);
    return map[persona].home;
  },

  logout(): void {
    useDemoStore.getState().setSession(null);
  },

  resetDemo(): void {
    useDemoStore.getState().resetDemo();
  },
};

export function homeFor(role: Role): string {
  return role === "owner" ? "/admin" : role === "seller" ? "/vendedor" : "/cliente";
}
