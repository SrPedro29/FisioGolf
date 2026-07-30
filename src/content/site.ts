/**
 * DADOS DO NEGÓCIO — edita este ficheiro e mais nenhum.
 *
 * Tudo o que é específico deste fisioterapeuta vive aqui: nome, morada,
 * contactos, horários. Nenhum componente escreve estes valores diretamente.
 *
 * Consequência prática: mudar o número de telefone é uma linha, não uma busca
 * pelo projeto. E quando quiseres migrar para um CMS, este ficheiro é o
 * contrato que a API tem de cumprir.
 *
 * ⚠️  OS VALORES ABAIXO SÃO PLACEHOLDERS. Procura por "TODO" e substitui.
 */

export interface OpeningHours {
  /** 1 = segunda ... 7 = domingo (ISO-8601). */
  dayOfWeek: number;
  /** "HH:mm" no fuso Europe/Lisbon. */
  opens: string;
  closes: string;
}

export const site = {
  /* --- Identidade -------------------------------------------------------- */

  // TODO: nome completo do fisioterapeuta
  practitionerName: "Nome do Fisioterapeuta",
  // TODO: número da Ordem dos Fisioterapeutas / cédula profissional
  professionalId: "CP 00000",
  // TODO: nome comercial da clínica
  clinicName: "Clínica de Fisioterapia do Golfe",

  /* --- Contactos --------------------------------------------------------- */

  // TODO: telefone em formato E.164 (necessário para o link tel: funcionar)
  phone: "+351210000000",
  // TODO: versão legível para mostrar na página
  phoneDisplay: "+351 210 000 000",
  // TODO: email público de contacto
  email: "geral@exemplo.pt",
  // TODO: número de WhatsApp (deixa string vazia para esconder o botão)
  whatsapp: "+351910000000",

  /* --- Consultório ------------------------------------------------------- */

  address: {
    // TODO: morada completa
    street: "Rua Exemplo, 123",
    postalCode: "1000-000",
    city: "Lisboa",
    region: "Lisboa",
    country: "PT",
  },

  /**
   * TODO: coordenadas exatas do consultório.
   * Como obter: Google Maps -> clique direito no local -> clica nas coordenadas
   * para copiar. Servem para o mapa embutido e para o JSON-LD do LocalBusiness,
   * que é o que faz aparecer no "perto de mim".
   */
  coordinates: {
    latitude: 38.7223,
    longitude: -9.1393,
  },

  /**
   * TODO: horário real de atendimento.
   * É a base do gerador de slots do agendamento (Fase 3) — os horários
   * disponíveis nascem daqui menos o que já está ocupado no Google Calendar.
   */
  openingHours: [
    { dayOfWeek: 1, opens: "09:00", closes: "19:00" },
    { dayOfWeek: 2, opens: "09:00", closes: "19:00" },
    { dayOfWeek: 3, opens: "09:00", closes: "19:00" },
    { dayOfWeek: 4, opens: "09:00", closes: "19:00" },
    { dayOfWeek: 5, opens: "09:00", closes: "18:00" },
  ] satisfies OpeningHours[],

  /** Fuso do consultório. Não mudar sem rever a lógica de slots. */
  timeZone: "Europe/Lisbon",

  /** Duração padrão de uma consulta, em minutos. */
  sessionDurationMinutes: 60,

  /* --- Redes sociais (string vazia esconde o ícone) ---------------------- */

  social: {
    instagram: "",
    linkedin: "",
    facebook: "",
  },
} as const;

export type Site = typeof site;

/** Morada numa linha, para o footer e para o JSON-LD. */
export function formattedAddress(): string {
  const { street, postalCode, city } = site.address;
  return `${street}, ${postalCode} ${city}`;
}
