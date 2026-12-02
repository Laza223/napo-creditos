/**
 * Códigos visibles para personas: recibos, rendiciones, operaciones, certificados, PIN y DNI.
 */

/** "REC-000142", "REND-000012", "OP-0012". */
export function formatSequence(prefix: string, value: number, width = 6): string {
  return `${prefix}-${String(value).padStart(width, "0")}`;
}

/** Sin 0/O ni 1/I/L para que se pueda dictar por teléfono sin errores. */
const CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

function randomChunk(random: () => number, length: number): string {
  let chunk = "";
  for (let i = 0; i < length; i += 1) {
    chunk += CODE_ALPHABET[Math.floor(random() * CODE_ALPHABET.length)] ?? "X";
  }
  return chunk;
}

/** "NAPO-8K4M-29PQ". */
export function generateCertificateCode(random: () => number, prefix = "NAPO"): string {
  return `${prefix}-${randomChunk(random, 4)}-${randomChunk(random, 4)}`;
}

export function isCertificateCodeShape(code: string): boolean {
  return /^[A-Z0-9]{2,8}-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code);
}

/** PIN numérico de 6 dígitos (no arranca con 0 para que no se pierda al copiarlo). */
export function generatePin(random: () => number): string {
  let pin = String(1 + Math.floor(random() * 9));
  for (let i = 0; i < 5; i += 1) pin += String(Math.floor(random() * 10));
  return pin;
}

/** "16420412" → "16.420.412". */
export function formatDni(dni: string): string {
  const digits = dni.replace(/\D/g, "");
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/** "16420412" → "**.***.412". */
export function maskDni(dni: string): string {
  const formatted = formatDni(dni);
  const digitCount = formatted.replace(/\D/g, "").length;
  let seen = 0;
  return formatted.replace(/\d/g, (digit) => {
    seen += 1;
    return seen > digitCount - 3 ? digit : "*";
  });
}

/** "549 2323 412345" legible a partir de "5492323412345". */
export function formatPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  const local = digits.startsWith("549") ? digits.slice(3) : digits;
  if (local.length !== 10) return phone;
  const areaLength = local.startsWith("11") ? 2 : 4;
  return `${local.slice(0, areaLength)} ${local.slice(areaLength, areaLength + (areaLength === 2 ? 4 : 2))}-${local.slice(areaLength + (areaLength === 2 ? 4 : 2))}`;
}

/**
 * Normaliza un celular argentino escrito a mano ("02323 15 412345", "11 5555-1234") a formato wa.me.
 * Devuelve null si no se puede interpretar. Base: alquilacerca/src/lib/phone.ts.
 */
export function normalizeArPhone(input: string): string | null {
  let digits = input.replace(/\D/g, "");
  if (digits.startsWith("0054")) digits = digits.slice(2);
  if (digits.startsWith("54") && digits.length >= 12) {
    digits = digits.slice(2);
    if (digits.startsWith("9") && digits.length >= 11) digits = digits.slice(1);
  }
  if (digits.startsWith("0")) digits = digits.slice(1);
  if (digits.length === 12) {
    const areaLengths = digits.startsWith("11") ? [2] : [4, 3];
    for (const length of areaLengths) {
      if (digits.slice(length, length + 2) === "15") {
        digits = digits.slice(0, length) + digits.slice(length + 2);
        break;
      }
    }
  }
  if (!/^(11\d{8}|[23]\d{9})$/.test(digits)) return null;
  return `549${digits}`;
}

export function newId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
