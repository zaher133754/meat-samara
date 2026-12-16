import { lookup } from 'node:dns/promises';
import nodemailer from 'nodemailer';

export const isMailbox = (value) => /^[a-z\d.!#$%&'*+/=?^_`{|}~-]+@[a-z\d-]+(?:\.[a-z\d-]+)+$/i.test(value);

export function createFeedbackMailer(env) {
  const mailbox = env.YANDEX_MAIL_ADDRESS?.trim();
  const appPassword = env.YANDEX_MAIL_APP_PASSWORD?.trim();
  const useYandexMail = Boolean(mailbox && appPassword);
  const from = useYandexMail ? mailbox : env.FEEDBACK_FROM_EMAIL?.trim();
  const to = env.FEEDBACK_TO_EMAIL?.trim() || (useYandexMail ? mailbox : '');
  const user = useYandexMail ? mailbox : env.POSTBOX_KEY_ID?.trim();
  const pass = useYandexMail ? appPassword : env.POSTBOX_API_KEY?.trim();
  if (!user || !pass || !from || !to || !isMailbox(from) || !isMailbox(to)) return null;

  const hostname = useYandexMail ? 'smtp.yandex.ru' : 'postbox.cloud.yandex.net';
  return async ({ name, email, message }) => {
    const { address } = await lookup(hostname);
    const transport = nodemailer.createTransport({
      host: address,
      port: 465,
      secure: true,
      tls: { servername: hostname },
      auth: { user, pass },
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 15000
    });
    await transport.sendMail({
      from: { name: 'Мясное Самарское Медиа', address: from },
      to: { address: to },
      replyTo: { address: email },
      subject: 'Новое обращение в редакцию',
      text: `Имя: ${name}\nПочта для ответа: ${email}\n\n${message}`,
      disableFileAccess: true,
      disableUrlAccess: true
    });
  };
}
