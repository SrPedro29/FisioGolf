import { THEME_IDS } from "./palettes";
import {
  OVERRIDE_KEY_PATTERN,
  OVERRIDE_VALUE_PATTERN,
  THEME_OVERRIDES_KEY,
  THEME_STORAGE_KEY,
} from "./storage";

/**
 * SCRIPT ANTI-FLASH.
 *
 * O problema: o tema guardado vive em localStorage, que só existe no browser.
 * Se esperássemos pelo React para o aplicar, o utilizador veria o tema default
 * durante um frame e só depois o seu — o clássico "flash of wrong theme".
 *
 * A solução: este script corre de forma síncrona no <head>, ANTES do primeiro
 * paint, e escreve `data-theme` no <html>. O CSS de todos os temas já está na
 * página, pelo que o browser pinta logo à primeira com as cores certas.
 *
 * Restrições que explicam o estilo do código:
 *   - minificado à mão (vai inline em todas as páginas, cada byte conta);
 *   - ES5 sem dependências (corre antes de qualquer bundle);
 *   - try/catch obrigatório — localStorage lança em modo privado do Safari e
 *     quando cookies de terceiros estão bloqueadas;
 *   - valida tudo o que lê (ver comentário de segurança em storage.ts).
 */
export function buildThemeInitScript(): string {
  return [
    "(function(){try{",
    `var i=${JSON.stringify(THEME_IDS)},d=document.documentElement;`,
    `var t=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});`,
    "if(i.indexOf(t)>-1)d.setAttribute('data-theme',t);",
    `var r=localStorage.getItem(${JSON.stringify(THEME_OVERRIDES_KEY)});`,
    "if(r){var o=JSON.parse(r);",
    `var k=${OVERRIDE_KEY_PATTERN.toString()},v=${OVERRIDE_VALUE_PATTERN.toString()};`,
    "for(var p in o){if(k.test(p)&&typeof o[p]==='string'&&v.test(o[p]))d.style.setProperty(p,o[p]);}}",
    "}catch(e){}})();",
  ].join("");
}
