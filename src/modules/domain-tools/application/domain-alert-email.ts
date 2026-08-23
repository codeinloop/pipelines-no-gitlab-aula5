import { getAppUrl } from "@/shared/env";
import { DEFAULT_LOCALE } from "@/shared/types/locale";

import type { MonitoredDomain } from "../domain/monitoring";
import type { DomainNotificationCandidate } from "./notification-policy";
import type { UserContact } from "./ports/monitoring-ports";

export interface DomainAlertEmailInput {
  readonly user: UserContact;
  readonly domain: MonitoredDomain;
  readonly candidate: DomainNotificationCandidate;
}

/** URL do painel de monitoramento — destino do CTA e do link de gerenciamento do rodapé. */
export function monitoringDashboardUrl(): string {
  return `${getAppUrl()}/${DEFAULT_LOCALE}/tools/domain-tools/monitoring`;
}

export function renderDomainAlertText(input: DomainAlertEmailInput): string {
  const greeting = input.user.name ? `Hi ${input.user.name},` : "Hi,";
  const url = monitoringDashboardUrl();

  return [
    greeting,
    "",
    input.candidate.reason,
    "",
    `Domain: ${input.domain.domain}`,
    `Registrar: ${input.domain.registrar ?? "Unavailable"}`,
    `Expiration: ${formatDate(input.domain.expirationDate)}`,
    `Days until expiration: ${input.domain.daysUntilExpiration ?? "Unavailable"}`,
    `Last checked: ${formatDate(input.domain.lastCheckedAt)}`,
    "",
    `Review your monitored domains: ${url}`,
    "",
    "--",
    `You're receiving this alert because domain monitoring is enabled for ${input.domain.domain} on your Codetools account (${input.user.email}).`,
    `To stop these alerts, remove the domain from monitoring: ${url}`,
  ].join("\n");
}

/**
 * HTML de email seguindo as práticas documentadas para clientes de email:
 * layout em <table role="presentation">, CSS 100% inline, largura máxima de
 * 600px, preheader oculto, botão "bulletproof" (td com bgcolor + <a> em bloco),
 * font stack de sistema e nenhuma imagem externa (imagens são bloqueadas por
 * padrão em vários clientes). Todos os valores dinâmicos passam por escape.
 */
export function renderDomainAlertHtml(input: DomainAlertEmailInput): string {
  const url = monitoringDashboardUrl();
  const brandUrl = getAppUrl();
  const greeting = input.user.name ? `Hi ${escapeHtml(input.user.name)},` : "Hi,";
  const days = input.domain.daysUntilExpiration;
  const tone = daysTone(days);
  const year = new Date().getFullYear();

  const rows = [
    ["Domain", escapeHtml(input.domain.domain)],
    ["Registrar", escapeHtml(input.domain.registrar ?? "Unavailable")],
    ["Expiration date", escapeHtml(formatDate(input.domain.expirationDate))],
    ["Last checked", escapeHtml(formatDate(input.domain.lastCheckedAt))],
  ]
    .map(
      ([label, value], index) => `
        <tr>
          <td style="padding:12px 0;border-top:${index === 0 ? "none" : "1px solid #e4e7ec"};font:400 13px/1.4 ${FONT_STACK};color:#667085;">${label}</td>
          <td align="right" style="padding:12px 0;border-top:${index === 0 ? "none" : "1px solid #e4e7ec"};font:600 13px/1.4 ${FONT_STACK};color:#101828;">${value}</td>
        </tr>`
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light">
  <meta name="supported-color-schemes" content="light">
  <title>${escapeHtml(input.candidate.subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f2f4f7;">
  <!-- Preheader: aparece na prévia da inbox, invisível no corpo -->
  <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${escapeHtml(input.candidate.reason)}&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;</div>

  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#f2f4f7">
    <tr>
      <td align="center" style="padding:32px 16px;">
        <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;">

          <!-- Header / marca -->
          <tr>
            <td style="padding:0 8px 20px;">
              <a href="${brandUrl}" style="font:700 18px/1 ${FONT_STACK};color:#101828;text-decoration:none;">
                <span style="color:#475467;">&lt;/&gt;</span>&nbsp;Codetools
              </a>
            </td>
          </tr>

          <!-- Card principal -->
          <tr>
            <td style="background-color:#ffffff;border:1px solid #e4e7ec;border-radius:12px;padding:32px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="padding-bottom:16px;">
                    <span style="display:inline-block;padding:4px 10px;border-radius:999px;background-color:${tone.badgeBg};font:600 11px/1.4 ${FONT_STACK};color:${tone.badgeText};letter-spacing:.4px;text-transform:uppercase;">${escapeHtml(alertLabel(input.candidate.type))}</span>
                  </td>
                </tr>
                <tr>
                  <td style="font:700 22px/1.3 ${FONT_STACK};color:#101828;padding-bottom:8px;">${escapeHtml(input.candidate.subject)}</td>
                </tr>
                <tr>
                  <td style="font:400 14px/1.6 ${FONT_STACK};color:#475467;padding-bottom:24px;">
                    ${greeting}<br>
                    ${escapeHtml(input.candidate.reason)}
                  </td>
                </tr>

                ${days !== null ? renderDaysHighlight(days, tone) : ""}

                <tr>
                  <td style="padding-bottom:24px;">
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows}</table>
                  </td>
                </tr>

                <!-- CTA bulletproof -->
                <tr>
                  <td>
                    <table role="presentation" cellpadding="0" cellspacing="0">
                      <tr>
                        <td bgcolor="#101828" style="border-radius:8px;">
                          <a href="${url}" style="display:inline-block;padding:12px 24px;font:600 14px/1 ${FONT_STACK};color:#ffffff;text-decoration:none;border-radius:8px;">Review monitored domains</a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Rodapé -->
          <tr>
            <td style="padding:24px 8px 0;font:400 12px/1.7 ${FONT_STACK};color:#98a2b3;">
              You're receiving this alert because domain monitoring is enabled for
              <strong style="color:#667085;">${escapeHtml(input.domain.domain)}</strong> on your Codetools account
              (${escapeHtml(input.user.email)}).<br>
              Don't want these emails? <a href="${url}" style="color:#667085;text-decoration:underline;">Remove the domain from monitoring</a>.<br><br>
              © ${year} Codetools · <a href="${brandUrl}" style="color:#667085;text-decoration:underline;">${escapeHtml(stripProtocol(brandUrl))}</a>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

const FONT_STACK =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

interface DaysTone {
  readonly badgeBg: string;
  readonly badgeText: string;
  readonly boxBg: string;
  readonly boxBorder: string;
  readonly boxText: string;
}

/** Cor semântica pela urgência: <=7 dias crítico, <=30 atenção, resto neutro. */
function daysTone(days: number | null): DaysTone {
  if (days !== null && days <= 7) {
    return { badgeBg: "#fef3f2", badgeText: "#b42318", boxBg: "#fef3f2", boxBorder: "#fecdca", boxText: "#b42318" };
  }
  if (days !== null && days <= 30) {
    return { badgeBg: "#fffaeb", badgeText: "#b54708", boxBg: "#fffaeb", boxBorder: "#fedf89", boxText: "#b54708" };
  }
  return { badgeBg: "#eff8ff", badgeText: "#175cd3", boxBg: "#f9fafb", boxBorder: "#e4e7ec", boxText: "#101828" };
}

function renderDaysHighlight(days: number, tone: DaysTone): string {
  return `
                <tr>
                  <td style="padding-bottom:24px;">
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                      <tr>
                        <td align="center" style="background-color:${tone.boxBg};border:1px solid ${tone.boxBorder};border-radius:8px;padding:16px;">
                          <span style="font:700 32px/1 ${FONT_STACK};color:${tone.boxText};">${days}</span>
                          <span style="font:400 13px/1 ${FONT_STACK};color:${tone.boxText};">&nbsp;day${days === 1 ? "" : "s"} until expiration</span>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>`;
}

function alertLabel(type: DomainNotificationCandidate["type"]): string {
  switch (type) {
    case "expiration_threshold":
      return "Expiration alert";
    case "expiration_changed":
      return "Expiration changed";
    case "registrar_changed":
      return "Registrar changed";
    case "lookup_failed":
      return "Monitoring issue";
  }
}

function formatDate(value: string | null): string {
  if (!value) return "Unavailable";
  return value.slice(0, 10);
}

function stripProtocol(url: string): string {
  return url.replace(/^https?:\/\//u, "");
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
