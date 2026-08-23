import type { IEmailPort } from "@/core/application/ports/i-email-port";
import type { MonitoredDomain } from "../domain/monitoring";
import { renderDomainAlertHtml, renderDomainAlertText, type DomainAlertEmailInput } from "./domain-alert-email";
import type { DomainNotificationCandidate } from "./notification-policy";
import type { UserContact } from "./ports/monitoring-ports";

export class EmailNotificationService {
  constructor(private readonly email: IEmailPort) {}

  createDomainAlert(input: {
    readonly user: UserContact;
    readonly domain: MonitoredDomain;
    readonly candidate: DomainNotificationCandidate;
  }) {
    return createDomainAlertMessage(input);
  }

  async sendDomainAlert(input: {
    readonly user: UserContact;
    readonly domain: MonitoredDomain;
    readonly candidate: DomainNotificationCandidate;
  }): Promise<void> {
    await this.email.send(createDomainAlertMessage(input));
  }
}

function createDomainAlertMessage(input: DomainAlertEmailInput) {
  return {
    to: input.user.email,
    subject: `[Codetools] ${input.candidate.subject}`,
    text: renderDomainAlertText(input),
    html: renderDomainAlertHtml(input),
  };
}
