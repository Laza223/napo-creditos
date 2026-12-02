/**
 * Qué tema y qué portal le toca a cada ruta.
 * `noche`: Dueño y Vendedor. `papel`: Cliente, verificación y el "Modo sol" del vendedor.
 */
export type ThemeName = "noche" | "papel";
export type PortalName = "admin" | "vendedor" | "cliente" | "publico";
export type TextScale = "normal" | "grande";

export const PREFS_STORAGE_KEY = "napo-creditos-prefs";

export function portalFor(pathname: string): PortalName {
  if (pathname.startsWith("/admin")) return "admin";
  if (pathname.startsWith("/vendedor")) return "vendedor";
  if (pathname.startsWith("/cliente")) return "cliente";
  return "publico";
}

export function themeFor(pathname: string, sunMode: boolean): ThemeName {
  const portal = portalFor(pathname);
  if (portal === "cliente" || pathname.startsWith("/verificar")) return "papel";
  if (portal === "vendedor" && sunMode) return "papel";
  return "noche";
}

export const THEME_COLOR: Record<ThemeName, string> = { noche: "#000000", papel: "#ffffff" };

/**
 * Script que corre antes de pintar: deja el tema en <html> para que no haya un parpadeo
 * negro → blanco al abrir el portal del cliente. Es la misma regla que `themeFor`.
 */
export const THEME_BOOT_SCRIPT = `(function(){try{var p=location.pathname,s=false,t="normal",raw=localStorage.getItem("${PREFS_STORAGE_KEY}");if(raw){var st=(JSON.parse(raw)||{}).state||{};s=!!st.sunMode;t=st.textScale==="grande"?"grande":"normal"}var portal=p.indexOf("/admin")===0?"admin":p.indexOf("/vendedor")===0?"vendedor":p.indexOf("/cliente")===0?"cliente":"publico";var theme=portal==="cliente"||p.indexOf("/verificar")===0||(portal==="vendedor"&&s)?"papel":"noche";var d=document.documentElement;d.setAttribute("data-theme",theme);d.setAttribute("data-portal",portal);d.setAttribute("data-text",t)}catch(e){}})();`;
