// Sends mail through Gmail with an app password. Supabase Edge Functions
// block outgoing port 587, so this uses SMTPS on port 465.
import nodemailer from 'npm:nodemailer@6.9.16';

export type Mail = {
  to: string;
  subject: string;
  html: string;
  text: string;
  attachments?: { filename: string; content: Uint8Array; contentType: string }[];
};

export function mailerConfigured(): boolean {
  return Boolean(Deno.env.get('GMAIL_USER') && Deno.env.get('GMAIL_APP_PASSWORD'));
}

export async function sendMail(mail: Mail): Promise<void> {
  const user = Deno.env.get('GMAIL_USER')!;
  const transport = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: { user, pass: Deno.env.get('GMAIL_APP_PASSWORD')!.replace(/\s+/g, '') },
  });
  await transport.sendMail({
    from: { name: Deno.env.get('SELLER_NAME') ?? 'Seasons', address: user },
    to: mail.to,
    subject: mail.subject,
    html: mail.html,
    text: mail.text,
    attachments: mail.attachments?.map((a) => ({ ...a, content: a.content as unknown as Buffer })),
  });
}
