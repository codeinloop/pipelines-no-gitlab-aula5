import { createConnection, type Socket } from "node:net";
import { connect as connectTls, type ConnectionOptions, type TLSSocket } from "node:tls";

import type { EmailMessage, IEmailPort } from "@/core/application/ports/i-email-port";

export type SmtpSecurity = "plain" | "starttls" | "tls";

export interface SmtpConfig {
  readonly host: string;
  readonly port: number;
  readonly security: SmtpSecurity;
  readonly user: string | null;
  readonly password: string | null;
  readonly from: string;
  /** Display name do remetente (header From). O envelope (MAIL FROM) usa só o email. */
  readonly fromName: string | null;
  readonly timeoutMs: number;
}

type SmtpSocket = Socket | TLSSocket;
type SmtpWaiter = {
  resolve(lines: string[]): void;
  reject(error: Error): void;
};

export class SmtpEmailAdapter implements IEmailPort {
  constructor(private readonly config: SmtpConfig) {}

  async send(message: EmailMessage): Promise<void> {
    validateEmailAddress(this.config.from, "SMTP_FROM");
    validateEmailAddress(message.to, "message.to");
    validateHeaderValue(message.subject, "message.subject");

    const client = new SmtpClient(this.config);

    try {
      await client.connect();
      await client.command(`EHLO ${smtpDomain()}`, 250);

      if (this.config.security === "starttls") {
        await client.command("STARTTLS", 220);
        await client.upgradeToTls();
        await client.command(`EHLO ${smtpDomain()}`, 250);
      }

      if (this.config.user && this.config.password) {
        const token = Buffer.from(`\u0000${this.config.user}\u0000${this.config.password}`, "utf8").toString("base64");
        await client.command(`AUTH PLAIN ${token}`, 235);
      }

      await client.command(`MAIL FROM:<${this.config.from}>`, 250);
      await client.command(`RCPT TO:<${message.to}>`, [250, 251]);
      await client.command("DATA", 354);
      await client.writeData(formatMessage(this.config.from, this.config.fromName, message));
      await client.expect(250);
      await client.command("QUIT", 221);
    } finally {
      client.close();
    }
  }
}

class SmtpClient {
  private socket: SmtpSocket | null = null;
  private buffer = "";
  private responses: string[][] = [];
  private waiters: SmtpWaiter[] = [];

  constructor(private readonly config: SmtpConfig) {}

  async connect(): Promise<void> {
    this.socket = await new Promise<SmtpSocket>((resolve, reject) => {
      const onConnect = () => resolve(socket);
      const socket = this.config.security === "tls"
        ? connectTls({ host: this.config.host, port: this.config.port, servername: this.config.host }, onConnect)
        : createConnection({ host: this.config.host, port: this.config.port }, onConnect);

      const timeout = setTimeout(() => {
        socket.destroy(new Error("SMTP connection timed out"));
      }, this.config.timeoutMs);

      socket.setTimeout(this.config.timeoutMs, () => socket.destroy(new Error("SMTP socket timed out")));
      socket.once("error", reject);
      socket.once("close", () => clearTimeout(timeout));
    });

    this.socket.on("data", (chunk) => this.onData(chunk.toString("utf8")));
    this.socket.on("error", (error) => this.rejectWaiters(error));
    this.socket.on("close", () => this.rejectWaiters(new Error("SMTP socket closed")));
    await this.expect(220);
  }

  async upgradeToTls(): Promise<void> {
    const current = this.socket;
    if (!current) throw new Error("SMTP socket is not connected");

    this.socket = await new Promise<TLSSocket>((resolve, reject) => {
      const options: ConnectionOptions = {
        socket: current,
        servername: this.config.host,
      };
      const socket = connectTls(options, () => resolve(socket));
      socket.setTimeout(this.config.timeoutMs, () => socket.destroy(new Error("SMTP STARTTLS timed out")));
      socket.once("error", reject);
    });
    this.buffer = "";
    this.responses = [];
    this.waiters = [];
    this.socket.on("data", (chunk) => this.onData(chunk.toString("utf8")));
    this.socket.on("error", (error) => this.rejectWaiters(error));
    this.socket.on("close", () => this.rejectWaiters(new Error("SMTP socket closed")));
  }

  async command(command: string, expectedCode: number | ReadonlyArray<number>): Promise<string[]> {
    this.write(`${command}\r\n`);
    return this.expect(expectedCode);
  }

  async writeData(data: string): Promise<void> {
    this.write(`${data.replace(/\r?\n\./gu, "\r\n..")}\r\n.\r\n`);
  }

  async expect(expectedCode: number | ReadonlyArray<number>): Promise<string[]> {
    const lines = await this.readResponse();
    const code = Number(lines[lines.length - 1]?.slice(0, 3));
    const expected = Array.isArray(expectedCode) ? expectedCode : [expectedCode];

    if (!expected.includes(code)) {
      throw new Error(`SMTP expected ${expected.join("/")} but received: ${lines.join(" | ")}`);
    }

    return lines;
  }

  close(): void {
    this.socket?.destroy();
  }

  private write(value: string): void {
    if (!this.socket) throw new Error("SMTP socket is not connected");
    this.socket.write(value);
  }

  private readResponse(): Promise<string[]> {
    const response = this.responses.shift();
    if (response) return Promise.resolve(response);

    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        this.waiters = this.waiters.filter((waiter) => waiter.resolve !== resolve);
        reject(new Error("SMTP response timed out"));
      }, this.config.timeoutMs);

      this.waiters.push({
        resolve: (lines) => {
          clearTimeout(timeout);
          resolve(lines);
        },
        reject: (error) => {
          clearTimeout(timeout);
          reject(error);
        },
      });
    });
  }

  private onData(chunk: string): void {
    this.buffer += chunk;
    const lines = this.buffer.split(/\r?\n/u);
    this.buffer = lines.pop() ?? "";

    let current: string[] = [];
    for (const line of lines) {
      if (!line) continue;
      current.push(line);
      if (/^\d{3}\s/u.test(line)) {
        this.pushResponse(current);
        current = [];
      }
    }
  }

  private pushResponse(lines: string[]): void {
    const waiter = this.waiters.shift();
    if (waiter) {
      waiter.resolve(lines);
    } else {
      this.responses.push(lines);
    }
  }

  private rejectWaiters(error: Error): void {
    const waiters = this.waiters;
    this.waiters = [];
    for (const waiter of waiters) waiter.reject(error);
  }
}

function formatMessage(from: string, fromName: string | null, message: EmailMessage): string {
  const headers = [
    `From: ${formatFromHeader(from, fromName)}`,
    `To: ${message.to}`,
    `Subject: ${encodeHeader(message.subject)}`,
    "MIME-Version: 1.0",
    message.html ? "Content-Type: multipart/alternative; boundary=codetools-boundary" : "Content-Type: text/plain; charset=utf-8",
  ];

  if (!message.html) return `${headers.join("\r\n")}\r\n\r\n${message.text}`;

  return `${headers.join("\r\n")}\r\n\r\n--codetools-boundary\r\nContent-Type: text/plain; charset=utf-8\r\n\r\n${message.text}\r\n--codetools-boundary\r\nContent-Type: text/html; charset=utf-8\r\n\r\n${message.html}\r\n--codetools-boundary--`;
}

function formatFromHeader(from: string, fromName: string | null): string {
  const name = fromName?.trim();
  if (!name) return from;

  // Display name não-ASCII vira encoded-word; ASCII vai como quoted-string
  // (nomes com "." como "Codetools.dev" exigem aspas pelo RFC 5322).
  if (!/^[\x00-\x7F]*$/u.test(name)) return `${encodeHeader(name)} <${from}>`;
  return `"${name.replaceAll("\\", "\\\\").replaceAll('"', '\\"')}" <${from}>`;
}

function encodeHeader(value: string): string {
  validateHeaderValue(value, "header");
  return /^[\x00-\x7F]*$/u.test(value) ? value : `=?UTF-8?B?${Buffer.from(value, "utf8").toString("base64")}?=`;
}

function smtpDomain(): string {
  return process.env.SMTP_HELO_DOMAIN?.trim() || "codetools.local";
}

function validateHeaderValue(value: string, field: string): void {
  if (/[\r\n]/u.test(value)) throw new Error(`${field} must not contain CR or LF characters`);
}

function validateEmailAddress(value: string, field: string): void {
  validateHeaderValue(value, field);
  if (!/^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/u.test(value)) {
    throw new Error(`${field} must be a valid email address`);
  }
}
