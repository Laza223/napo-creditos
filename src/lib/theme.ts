/**
 * Tema y portal de cada ruta.
 * Toda la app va en `papel` (fondo blanco, tinta negra). `noche` queda definido en los tokens
 * por si algún día se quiere un modo oscuro, pero hoy ninguna pantalla lo usa.
 */
export type ThemeName = "noche" | "papel";
export type PortalName = "admin" | "vendedor" | "cliente" | "publico";
export type TextScale = "normal" | "grande";

export const PREFS_STORAGE_KEY = "napo-creditos-prefs";

export const APP_THEME: ThemeName = "papel";

export function portalFor(pathname: string): PortalName {
  if (pathname.startsWith("/admin")) return "admin";
  if (pathname.startsWith("/vendedor")) return "vendedor";
  if (pathname.startsWith("/cliente")) return "cliente";
  return "publico";
}

/**
 * Script que corre antes de pintar: deja el portal y el tamaño de letra en <html>
 * para que la letra grande del cliente no salte al cargar. Es la misma regla que `portalFor`.
 */
export const THEME_BOOT_SCRIPT = `(function(){try{var p=location.pathname,t="normal",raw=localStorage.getItem("${PREFS_STORAGE_KEY}");if(raw){var st=(JSON.parse(raw)||{}).state||{};t=st.textScale==="grande"?"grande":"normal"}var portal=p.indexOf("/admin")===0?"admin":p.indexOf("/vendedor")===0?"vendedor":p.indexOf("/cliente")===0?"cliente":"publico";var d=document.documentElement;d.setAttribute("data-theme","${APP_THEME}");d.setAttribute("data-portal",portal);d.setAttribute("data-text",t)}catch(e){}})();`;
