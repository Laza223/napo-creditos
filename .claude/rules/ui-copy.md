---
paths:
  - "src/app/**/*.tsx"
  - "src/components/**/*.tsx"
  - "src/lib/labels.ts"
  - "src/lib/feedback.ts"
  - "src/lib/whatsapp.ts"
  - "src/lib/business-rules.ts"
  - "src/store/commands.ts"
  - "docs/**/*.md"
  - "src/data/mock-seed.ts"
  - "src/store/demo-store.ts"
  - "src/lib/dates.ts"
  - "src/store/selectors.ts"
  - "src/config/brand.ts"
  - "src/app/manifest.ts"
---

# Reglas de redacción de interfaz (UI en español argentino)

## 1. Anti-traducción literal (código -> pantalla)
Nunca traduzcas al pie de la letra los nombres internos de TypeScript. Usá siempre este mapeo:
- `Operation` / `operations`: NUNCA "operación/operaciones". Usar "ventas y préstamos" (plural) o "crédito" / "cuenta" (singular; "venta" si es solo venta).
- `settled` / `settles`: NUNCA "saldar/saldada/saldaste". Usar "completa" / "completar" / "completaste" / "completó".
- `eligible` (comisión): NUNCA "habilitada". Usar "Lista para pagar" (dueño) o "Lista para cobrar" (vendedor).
- `paid` (comisión): NUNCA "liquidada/liquidar". Usar "Pagada" / "Pagar".
- `override` (comisión): NUNCA "habilitar a mano". Usar "Liberar antes" / "Liberada a mano".
- `unreconciled`: En etiquetas y pills usar "Sin rendir" (no "En mano", porque al dueño lo confunde).
- `cancelled`: NUNCA "cancelada" (en Argentina suena a terminar de pagar). Usar "Anulada".
- `completed`: "Terminó de pagar" / "Todo pago" (nunca "Fecha de cancelación").
- `revoked` (certificado): NUNCA "revocado". Usar "Anulado".
- `partial`: "Pagó una parte" / "una parte" (evitar "a cuenta" o "pago parcial").

## 2. Palabras prohibidas y reemplazo exacto
Prohibido en cualquier texto visible, toast, error o WhatsApp:
`operación`, `saldar`, `liquidar`, `habilitar`, `revocar`, `auténtico`, `monto a financiar`, `resetear`, `servidor`, `identificador`, `lema`, `prefijo`, `el globo`, `oculto` (para producto inactivo), `préstamo de efectivo`.

Reemplazos fijos:
- `resetear` -> reiniciar
- `auténtico` -> real / válido
- `verificar` (acciones públicas del QR) -> comprobar
- `servidor` -> por internet
- `identificador` -> "Patente, IMEI o serie" (campo) / "Dato" (fallback)
- `lema` -> "Frase del negocio"
- `prefijo de certificados` -> "Letras del código del Libre de Deuda"
- `el globo` -> "el ícono de WhatsApp"
- `oculto` (producto) -> "Pausado"
- `préstamo de efectivo` -> "Préstamo en efectivo"
- `atraso perdonado` -> "Recargo perdonado"
- Precios de planes: siempre "Precio total final" (aclarando "Incluye la entrega si tiene") y "Entrega inicial".

## 3. Reglas por portal (quién habla y a quién)
- Dueño (`/admin`): lenguaje directo de gestión. El botón para recibir una rendición siempre dice "Recibir plata de {nombre}" (nunca "Rendir la caja de {nombre}", porque quien rinde es el cobrador). El botón central dice "Cargar", no "Nueva".
- Vendedor (`/vendedor`): frases cortas para leer en la calle con una mano. No repetir la misma etiqueta para dos cosas distintas en la misma pantalla (comisiones = "Listas para cobrar"; agenda de clientes = "A quién cobrarle").
- Cliente (`/cliente`): pensado para una persona de 70 años que usa Mercado Pago, Cuenta DNI o banco. Oraciones cortas, sin tecnicismos. Una cuenta del cliente puede ser una compra O un préstamo en efectivo: nunca escribir "esta compra" ni "Es tuyo" de forma genérica; usar "esta cuenta", "estos pagos" y "Ya está todo pago. No debés nada."
- Fechas: en cuotas ya pagas nunca escribir "Venció el..." (pudo pagarse antes del vencimiento); usar "Vencimiento: ...".

## 4. Botones, errores y tono
- Botones: verbo concreto + qué, a quién o cuánto ("Mandar por WhatsApp", "Recibir plata de Lucas", "Pagar $ 50.000 a Lucas"). Evitar genéricos como "Compartir", "Confirmar", "Aceptar", "Nuevo".
- Errores y estados vacíos: una sola frase diciendo qué pasó y qué hacer ahora. Cero códigos técnicos ni disculpas robóticas.
- Tono rioplatense sobrio: voseo natural (vos, tocá, pegá, cargá, escribí). Prohibido sobreactuar o caricaturizar: nada de "che", "bárbaro", "genial", "un golazo", "¡Listo el pollo!" ni abuso de signos de exclamación.

## 5. Ejemplos (Así NO / Así SÍ)
- MAL: "Rendir la caja de Lucas" -> BIEN: "Recibir plata de Lucas"
- MAL: "Liquidar $ 50.000 a Lucas" -> BIEN: "Pagar $ 50.000 a Lucas"
- MAL: "La última cuota absorbe la diferencia de redondeo." -> BIEN: "Si no da exacto, la diferencia se suma en la última cuota."
- MAL: "Certificado revocado. Este documento quedó sin efecto." -> BIEN: "Certificado anulado. Ya no tiene validez."
- MAL: "Terminaste de pagar. Es tuyo." -> BIEN: "Ya está todo pago. No debés nada."

## 6. Chequeo obligatorio antes de terminar cambios de UI
Antes de cerrar cualquier tarea que toque textos visibles, revisá el `git diff` buscando:
1. Palabras de la lista prohibida.
2. Etiquetas duplicadas para conceptos distintos en la misma pantalla.
3. Mensajes que asuman "compra" cuando también aplica a "préstamo".
4. Contradicciones entre el verbo del botón y quién tiene la sesión abierta (dueño vs vendedor vs cliente).
