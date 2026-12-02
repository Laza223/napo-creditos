# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Tres personas, cada una con su portal y su momento:

- **Napo, el dueño.** Tiene una financiera en Luján (Provincia de Buenos Aires): vende motos, autos, celulares y electrodomésticos en cuotas y da préstamos en efectivo. A las 8 de la mañana abre la app en el celular, con el mate, y necesita saber en 3 segundos cuánta plata tienen sus cobradores en el bolsillo, si entró una transferencia, quién está vencido, si hay un préstamo esperando su aprobación y cuánto stock le queda.
- **Lucas, vendedor y cobrador ("reventa").** Vende y cobra cuotas en la calle. Usa el celular con una mano, parado frente al cliente, muchas veces al sol. Tiene que cobrar un pago total o parcial en menos de 15 segundos, mandar un recibo serio por WhatsApp y saber sin dudas dos cosas: cuánta plata le debe a Napo y qué comisiones tiene habilitadas.
- **Raúl, cliente final.** Jubilado de 70 años con un Android de gama media. Lo intimidan las apps de banco, la letra chica gris, las tablas y la jerga. Quiere tranquilidad: cuándo vence la próxima cuota, cuánto es, cuántas pagó, dónde copia el alias, ver su recibo y mostrar su Libre de Deuda.

## Product Purpose

Un mini-ERP propio para una financiera informal argentina: stock, ventas en cuotas, préstamos, cobranza en la calle, caja y comisiones. Hoy es una demo interactiva (PWA) con datos en el celular; con ella Napo decide si paga la seña. Aprobada, se le conecta Supabase + Drizzle por debajo sin rehacer las pantallas.

Éxito: Napo recorre los tres portales en su celular, prueba flujos reales y siente que el sistema es suyo y está bajo control.

## Positioning

- Es de Napo: no cobra un porcentaje de sus ventas (venía de Contagram, que le cobraba más cuanto más crecía).
- Controla la plata que anda en la calle: lo que cobra un vendedor queda "en mano" hasta que el dueño lo recibe, y la comisión del vendedor se habilita sola recién cuando la Cuota 1 está pagada **y** rendida.
- El cliente final tiene su propio portal, con recibos y un Certificado de Libre de Deuda que se verifica con QR.

## Operating Context

- Operación informal: sin factura fiscal, sin checkout y sin débito automático. Se paga copiando el alias y avisando por WhatsApp (`wa.me`).
- Pesos y dólares conviven y nunca se suman ni se convierten.
- Planes 100% manuales: entrega opcional, total financiado a mano, cantidad de cuotas y frecuencia semanal, quincenal o mensual.
- Pagos parciales de cualquier monto, que se reparten en cascada por las cuotas más viejas y dan un solo recibo.
- Recargo por atraso opcional y siempre perdonable.
- Tres medios de pago: efectivo, transferencia al cobrador, transferencia directa al dueño (que el dueño confirma).
- "Rendir caja": el dueño recibe la plata de un cobrador y queda una rendición que no se puede tocar.
- Nada se borra: los pagos se anulan con motivo y los certificados se revocan.

## Capabilities and Constraints

- Next.js (App Router), React, TypeScript estricto, Tailwind, Zustand persistido en `localStorage`. Sin backend en esta etapa.
- La lógica de negocio es pura y vive separada de la interfaz (`src/lib`, `src/store/commands.ts`).
- Toda la plata se guarda en centavos enteros y se muestra en formato argentino (`$ 1.200.000`, `USD 500`).
- El vendedor nunca recibe el costo de compra ni la ganancia.
- Los datos de la demo viven en cada celular: un certificado emitido en vivo solo se verifica en ese celular; el precargado (`NAPO-8K4M-29PQ`) se verifica desde cualquiera.
- Sin dependencias nuevas sin consultar al dueño del repo.

## Brand Commitments

- Nombre: **NAPO CRÉDITOS**. Bajada: `COMPRA • VENTA • FINANCIACIÓN`. Lema: *TU PRÓXIMA COMPRA, MÁS CERCA*.
- Logo: monograma N dentro de una escuadra abierta, en un aro blanco fino sobre negro. Rubros: vehículos, celulares, electrodomésticos.
- Monocromo de banca privada en papel: fondo blanco, tinta negra, líneas finas (decisión del dueño: nada de fondo negro). El color solo aparece con significado financiero (cobrado, en mano o parcial, vencido).
- El portal del cliente va sobre fondo blanco tipo papel, con letra negra grande (decisión del dueño del producto).
- Idioma: español rioplatense natural ("vos", "plata en mano", "rendir caja", "cuota", "Libre de Deuda", "alias"). Nada de inglés en la interfaz.
- La configuración de marca está centralizada para poder clonar el producto para otra financiera.

## Evidence on Hand

- Logo oficial entregado por el dueño (imagen circular 1024×1024).
- Escenarios de la reunión precargados y cubiertos por tests (`src/data/mock-seed.test.ts`): Raúl, María, Ezequiel, Sofía, la transferencia de Matías, el catálogo de 4 productos.
- No hay testimonios, clientes reales ni métricas: no inventarlos. El WhatsApp de la financiera es un número de ejemplo.

## Product Principles

1. **Una pantalla, una acción principal**, abajo y al alcance del pulgar, con un botón que dice lo que hace, cuánto y a quién.
2. **El color es el estado de la plata**, nunca decoración, y siempre va acompañado de ícono y palabra.
3. **La cifra es la protagonista.** Pesos y dólares van en renglones separados.
4. **Confirmar solo lo que no tiene vuelta** (rendir caja, anular un pago). Lo demás se hace en un toque y se puede deshacer.
5. **Si un jubilado tiene que entrecerrar los ojos o adivinar un botón, el diseño falló.**

## Accessibility & Inclusion

- Zonas de toque de 48 px o más (60 px en el portal del cliente), con separación generosa.
- Contraste mínimo 4,5:1 en toda la app y 7:1 en el portal del cliente.
- Ningún estado se comunica solo con color.
- El portal del cliente no usa tablas, no depende de gestos y permite agrandar la letra.
- Uso a una mano y bajo el sol en el portal del vendedor (toda la app va en fondo blanco).
