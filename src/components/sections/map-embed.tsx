"use client";

import { MapPin, ShieldQuestion } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { site } from "@/content/site";

/**
 * MAPA COM CARREGAMENTO SOB PEDIDO.
 *
 * PORQUE NÃO UM <iframe> DIRETO
 *
 * 1. RGPD. Um iframe do Google Maps carrega no momento em que a página abre e
 *    envia o IP do visitante para o Google, que pode definir cookies — antes de
 *    qualquer consentimento. Num site de saúde na UE isso é um problema real,
 *    não teórico: já houve decisões de autoridades europeias sobre exatamente
 *    este padrão (o caso conhecido do Google Fonts, com o mesmo raciocínio).
 *
 * 2. Performance. O embed do Maps traz várias centenas de kB de JavaScript de
 *    terceiros. Numa secção que a maioria dos visitantes nem chega a ver, é peso
 *    puro — e conta para as Core Web Vitals.
 *
 * A solução aqui carrega zero recursos do Google até o visitante clicar. Quem
 * quer o mapa tem-no a um clique; quem só quer a morada nunca partilha nada.
 *
 * Nota: mesmo assim é necessário permitir `frame-src https://www.google.com` na
 * Content-Security-Policy da Fase 4, senão o iframe é bloqueado ao ser inserido.
 */
export function MapEmbed({
  title,
  privacyTitle,
  privacyBody,
  loadLabel,
  note,
}: {
  title: string;
  privacyTitle: string;
  privacyBody: string;
  loadLabel: string;
  note: string;
}) {
  const [loaded, setLoaded] = useState(false);

  const { latitude, longitude } = site.coordinates;
  /* O embed básico do Maps não exige chave de API — apenas `output=embed`. */
  const src = `https://www.google.com/maps?q=${latitude},${longitude}&z=16&output=embed`;

  if (loaded) {
    return (
      <iframe
        title={title}
        src={src}
        /* `lazy` evita o pedido caso o utilizador clique e saia de imediato. */
        loading="lazy"
        /*
         * `no-referrer-when-downgrade` impede que o URL da nossa página seja
         * enviado ao Google em ligações não seguras.
         */
        referrerPolicy="no-referrer-when-downgrade"
        className="border-border h-full min-h-80 w-full rounded-xl border"
      />
    );
  }

  return (
    <div className="border-border bg-muted/60 flex min-h-80 flex-col items-center justify-center gap-4 rounded-xl border p-8 text-center">
      <span
        aria-hidden="true"
        className="bg-surface text-primary shadow-subtle flex size-12 items-center justify-center rounded-full"
      >
        <MapPin className="size-5.5" />
      </span>

      <div>
        <p className="text-foreground font-semibold">{privacyTitle}</p>
        <p className="text-muted-foreground mx-auto mt-2 max-w-sm text-sm leading-relaxed">
          {privacyBody}
        </p>
      </div>

      <Button variant="primary" onClick={() => setLoaded(true)}>
        {loadLabel}
      </Button>

      <p className="text-muted-foreground flex items-center gap-1.5 text-xs">
        <ShieldQuestion aria-hidden="true" className="size-3.5 shrink-0" />
        {note}
      </p>
    </div>
  );
}
