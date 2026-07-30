import { getRequestConfig } from "next-intl/server";

import { defaultLocale, isLocale } from "./routing";

/**
 * Configuração por pedido: resolve o idioma e carrega as mensagens.
 *
 * `timeZone` fixado em "Europe/Lisbon" é crítico para o agendamento. Sem isto,
 * o servidor formataria horas em UTC (a timezone de qualquer runtime
 * serverless) e um slot das 09:00 apareceria como 08:00 no verão português.
 * Fixar aqui garante que servidor e cliente falam do mesmo relógio.
 */
export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = isLocale(requested) ? requested : defaultLocale;

  return {
    locale,
    messages: (await import(`../../messages/${locale}.json`)).default,
    timeZone: "Europe/Lisbon",
  };
});
