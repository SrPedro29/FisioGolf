import "server-only";

import { Resend } from "resend";

import { serverEnv } from "@/lib/env.server";

/**
 * Cliente Resend, criado à primeira utilização.
 *
 * A instanciação preguiçosa é necessária, não estética: criar o cliente no topo
 * do módulo obrigaria a ter `RESEND_API_KEY` presente sempre que este ficheiro
 * fosse importado — incluindo durante `next build`, que avalia módulos para
 * gerar as páginas estáticas. O build passaria a exigir credenciais de produção
 * em qualquer máquina, CI incluído.
 */
let client: Resend | null = null;

export function resendClient(): Resend {
  if (!client) {
    client = new Resend(serverEnv().RESEND_API_KEY);
  }
  return client;
}
