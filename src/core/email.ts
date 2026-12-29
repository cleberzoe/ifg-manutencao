import nodemailer from "nodemailer";
import { emailHabilitado, env } from "./env";

export interface Mensagem {
  para: string;
  assunto: string;
  texto: string;
  html: string;
}

/** Envia um e-mail pelo SMTP configurado. Lança erro se o servidor recusar. */
export async function enviarEmail(m: Mensagem) {
  if (!emailHabilitado()) throw new Error("Envio de e-mail não configurado (SMTP_USUARIO e SMTP_SENHA).");
  const e = env();
  const local = e.SMTP_HOST === "localhost" || e.SMTP_HOST === "127.0.0.1";
  const transporte = nodemailer.createTransport({
    host: e.SMTP_HOST,
    port: e.SMTP_PORT,
    secure: e.SMTP_PORT === 465,
    // Fora da porta 465, só envia a senha depois de abrir a conexão criptografada
    requireTLS: !local,
    auth: {
      user: e.SMTP_USUARIO,
      // O Google mostra a senha de app em blocos separados por espaço
      pass: e.SMTP_HOST === "smtp.gmail.com" ? e.SMTP_SENHA?.replace(/\s/g, "") : e.SMTP_SENHA,
    },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });
  await transporte.sendMail({
    from: { name: "GEAD – IFG Senador Canedo", address: e.EMAIL_REMETENTE || e.SMTP_USUARIO! },
    to: m.para,
    subject: m.assunto,
    text: m.texto,
    html: m.html,
  });
}
