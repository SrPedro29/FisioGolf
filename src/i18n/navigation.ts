import { createNavigation } from "next-intl/navigation";

import { routing } from "./routing";

/**
 * Wrappers de navegação com consciência de idioma.
 *
 * REGRA DO PROJETO: importa `Link` daqui, NUNCA de "next/link".
 *
 * Porquê? Estes wrappers conhecem os `pathnames` traduzidos. Escreves sempre
 * o caminho interno — `<Link href="/agendamento">` — e o next-intl produz
 * `/agendamento` em PT e `/en/booking` em EN, automaticamente. Com o Link do
 * Next teríamos de calcular o URL à mão em cada sítio, e um esquecimento
 * enviaria um utilizador inglês para uma página portuguesa.
 *
 * Bónus: o `href` fica tipado contra o mapa de `pathnames`, logo um caminho
 * inexistente é erro de compilação, não um 404 em produção.
 */
export const { Link, redirect, usePathname, useRouter, getPathname } = createNavigation(routing);
