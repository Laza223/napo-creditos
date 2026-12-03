@AGENTS.md

# NAPO CRÉDITOS

## Qué es este proyecto
- Demo interactiva (PWA) de una financiera argentina: ventas en cuotas, préstamos, cobranza, caja y comisiones.
- Next.js, TypeScript y Zustand en `localStorage`; sin backend en esta etapa.
- Leé `PRODUCT.md` solo si vas a cambiar reglas de negocio o flujos de producto.

## Comandos de verificación
- Tests: `pnpm test`
- Typecheck: `pnpm typecheck`
- Lint: `pnpm lint`
- Build: `pnpm build`
- Después de editar código, corré siempre `pnpm test` y `pnpm typecheck` antes de dar la tarea por cerrada.

## Mapa de código
- Lógica pura: `src/lib/` (reglas en `business-rules.ts`) y `src/store/commands.ts`.
- Selectores: `src/store/selectors.ts`.
- Estado y datos: `src/store/demo-store.ts`, `src/store/demo-data.ts` (forma), `src/data/mock-seed.ts` (seed), `src/types/domain.ts`.
- Textos compartidos: `src/lib/labels.ts`, `src/lib/feedback.ts`, `src/lib/whatsapp.ts`.
- Portales: `src/app/admin` (dueño), `src/app/vendedor`, `src/app/cliente`, `src/app/verificar` (público, QR).
- Hojas de acción: `src/components/flows/`. Vistas: `src/components/views/`.
- Marca configurable: `src/config/brand.ts`.

## Invariantes que NUNCA se rompen
- Toda la plata va en centavos enteros. `ARS` y `USD` nunca se suman ni se convierten.
- El vendedor nunca recibe ni ve el costo de compra ni la ganancia: `sellerCatalog` saca el costo; en pantallas compartidas, costo y ganancia solo para el dueño.
- Nada se borra: los pagos se anulan con motivo y los certificados se anulan (`revoked` en datos, "Anulado" en UI).
- La comisión del vendedor se habilita sola únicamente cuando la Cuota 1 está paga completa y rendida. Única excepción: el dueño la libera antes a mano, con motivo.
- Si cambia la forma de `DemoData` o textos guardados en el seed, subí `DEMO_DATA_VERSION` en `src/store/demo-data.ts`.
- No agregues dependencias nuevas sin preguntar primero.

## Redacción de interfaz
- Todo texto visible al usuario sigue `.claude/rules/ui-copy.md` sin excepción.
