/**
 * Contraste de los dos temas, medido sobre los valores reales de globals.css.
 * Piso: 4,5:1 para todo texto; 7:1 en papel (portal del cliente y documentos);
 * 3:1 para los bordes de los controles (WCAG 1.4.11).
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const css = readFileSync(fileURLToPath(new URL("./globals.css", import.meta.url)), "utf8");

function tokens(theme: string): Record<string, string> {
  const start = css.indexOf(`/* tokens:${theme} */`);
  const end = css.indexOf("/* tokens:end */", start);
  if (start === -1 || end === -1) throw new Error(`No encuentro los tokens de ${theme}`);
  const found: Record<string, string> = {};
  for (const match of css.slice(start, end).matchAll(/--napo-([a-z-]+):\s*(#[0-9a-f]{6})\s*;/gi)) {
    found[match[1]!] = match[2]!;
  }
  return found;
}

function luminance(hex: string): number {
  const channel = (i: number) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const BACKGROUNDS = ["canvas", "surface", "elevated", "field"];
const TEXTS = ["fg", "fg-muted", "fg-subtle", "ink"];
const STATES = ["success", "warning", "danger"];

for (const [theme, minimum] of [
  ["noche", 4.5],
  ["papel", 7],
] as const) {
  describe(`tema ${theme}`, () => {
    const t = tokens(theme);
    const pair = (fg: string, bg: string) => {
      const a = t[fg];
      const b = t[bg];
      if (!a || !b) throw new Error(`Falta el token ${fg} o ${bg}`);
      return contrast(a, b);
    };

    it("tiene todos los tokens", () => {
      for (const name of [...BACKGROUNDS, ...TEXTS, "fg-faint", "hairline", "line", "on-ink"]) expect(t[name]).toBeTruthy();
      for (const state of STATES) {
        for (const form of [state, `${state}-text`, `${state}-tint`, `on-${state}`]) expect(t[form]).toBeTruthy();
      }
    });

    it(`texto sobre cada superficie ≥ ${minimum}:1`, () => {
      for (const bg of BACKGROUNDS) {
        for (const fg of TEXTS) {
          expect(pair(fg, bg), `${fg} sobre ${bg}`).toBeGreaterThanOrEqual(minimum);
        }
      }
    });

    it(`texto de estado sobre superficies y sobre su fondo suave ≥ ${minimum}:1`, () => {
      for (const state of STATES) {
        for (const bg of [...BACKGROUNDS, `${state}-tint`]) {
          expect(pair(`${state}-text`, bg), `${state}-text sobre ${bg}`).toBeGreaterThanOrEqual(minimum);
        }
      }
    });

    it("texto sobre los rellenos (botón principal y estados) ≥ 4,5:1", () => {
      expect(pair("on-ink", "ink")).toBeGreaterThanOrEqual(7);
      for (const state of STATES) {
        expect(pair(`on-${state}`, state), `on-${state} sobre ${state}`).toBeGreaterThanOrEqual(4.5);
      }
    });

    it("bordes de controles y texto secundario apagado ≥ 3:1", () => {
      for (const bg of ["canvas", "surface", "elevated"]) {
        expect(pair("line", bg), `line sobre ${bg}`).toBeGreaterThanOrEqual(3);
        expect(pair("fg-faint", bg), `fg-faint sobre ${bg}`).toBeGreaterThanOrEqual(3);
      }
    });
  });
}
