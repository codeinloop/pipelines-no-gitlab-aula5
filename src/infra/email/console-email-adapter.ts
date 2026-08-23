import type { EmailMessage, IEmailPort } from "@/core/application/ports/i-email-port";

export class ConsoleEmailAdapter implements IEmailPort {
  async send(message: EmailMessage): Promise<void> {
    console.info("[email] SMTP not configured; email was not sent", {
      to: message.to,
      subject: message.subject,
    });
  }
}
