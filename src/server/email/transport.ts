import "server-only";

export type Email = { to: string; subject: string; text: string; html: string };
export type EmailTransport = { send(message: Email): Promise<void> };

// Private, bounded development mailbox. Never expose it through a route or logs.
export function createMailbox() {
  const messages = new Map<string, Email>();
  return {
    async send(message: Email) {
      messages.delete(message.to);
      messages.set(message.to, message);
      if (messages.size > 50) {
        const oldest = messages.keys().next().value;
        if (oldest !== undefined) messages.delete(oldest);
      }
    },
    take(recipient: string) {
      const message = messages.get(recipient);
      messages.delete(recipient);
      return message;
    },
  };
}

// Share the same mailbox across Next.js development module reloads.
const local = globalThis as typeof globalThis & { recoveryMailbox?: ReturnType<typeof createMailbox> };
export const emailTransport: EmailTransport | undefined = process.env.NODE_ENV === "production"
  ? undefined
  : (local.recoveryMailbox ??= createMailbox());
