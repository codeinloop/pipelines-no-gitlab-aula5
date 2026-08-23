import type { Locale } from "@/shared/types/locale";

export interface MonitoringContent {
  readonly title: string;
  /** Rótulo curto pra navegação (tabs, sidebar compacto). */
  readonly navLabel: string;
  /** CTA da ferramenta nos cards de landing/home. */
  readonly cta: string;
  readonly description: string;
  readonly emailEnabledTitle: string;
  readonly emailEnabledDescription: string;
  readonly dashboardTitle: string;
  readonly addDomain: string;
  readonly inputLabel: string;
  readonly inputPlaceholder: string;
  readonly emptyTitle: string;
  readonly emptyDescription: string;
  readonly remove: string;
  readonly lastChecked: string;
  readonly registrar: string;
  readonly expiration: string;
  readonly daysLeft: string;
  readonly nameservers: string;
  readonly status: string;
  readonly unavailable: string;
  readonly requiresSignIn: string;
  readonly errors: {
    readonly addFailed: string;
    readonly addRetry: string;
    readonly removeFailed: string;
    readonly removeRetry: string;
  };
  readonly states: {
    readonly ok: string;
    readonly warning: string;
    readonly error: string;
  };
}

const CONTENT: Record<Locale, MonitoringContent> = {
  en: {
    title: "Domain monitoring",
    navLabel: "Monitoring",
    cta: "Monitor domains",
    description: "Save domains, track expiration and registrar changes, and receive email alerts when attention is needed.",
    emailEnabledTitle: "Email alerts enabled",
    emailEnabledDescription: "Domains are saved to your account, checked on a recurring schedule, and can generate notification emails when attention is needed.",
    dashboardTitle: "Monitored domains",
    addDomain: "Add domain",
    inputLabel: "Domain",
    inputPlaceholder: "example.com",
    emptyTitle: "No monitored domains yet",
    emptyDescription: "Add your first domain to start tracking expiration and status changes.",
    remove: "Remove",
    lastChecked: "Last checked",
    registrar: "Registrar",
    expiration: "Expiration",
    daysLeft: "Days left",
    nameservers: "Nameservers",
    status: "Status",
    unavailable: "Unavailable",
    requiresSignIn: "Requires sign-in · email alerts",
    errors: {
      addFailed: "Could not add the domain.",
      addRetry: "Could not add the domain. Please try again.",
      removeFailed: "Could not remove the domain.",
      removeRetry: "Could not remove the domain. Please try again.",
    },
    states: { ok: "OK", warning: "Warning", error: "Error" },
  },
  pt: {
    title: "Monitoramento de domínios",
    navLabel: "Monitoramento",
    cta: "Monitorar domínios",
    description: "Salve domínios, acompanhe expiração e mudanças de registrar, e receba alertas por email quando houver atenção pendente.",
    emailEnabledTitle: "Alertas por email ativados",
    emailEnabledDescription: "Domínios são salvos na sua conta, verificados de forma recorrente, e podem gerar emails de notificação quando exigirem atenção.",
    dashboardTitle: "Domínios monitorados",
    addDomain: "Adicionar domínio",
    inputLabel: "Domínio",
    inputPlaceholder: "exemplo.com",
    emptyTitle: "Nenhum domínio monitorado ainda",
    emptyDescription: "Adicione seu primeiro domínio para acompanhar expiração e mudanças de status.",
    remove: "Remover",
    lastChecked: "Última verificação",
    registrar: "Registrar",
    expiration: "Expiração",
    daysLeft: "Dias restantes",
    nameservers: "Nameservers",
    status: "Status",
    unavailable: "Indisponível",
    requiresSignIn: "Requer login · alertas por email",
    errors: {
      addFailed: "Não foi possível adicionar o domínio.",
      addRetry: "Não foi possível adicionar o domínio. Tente novamente.",
      removeFailed: "Não foi possível remover o domínio.",
      removeRetry: "Não foi possível remover o domínio. Tente novamente.",
    },
    states: { ok: "OK", warning: "Atenção", error: "Erro" },
  },
};

export function getMonitoringContent(locale: Locale): MonitoringContent {
  return CONTENT[locale];
}
