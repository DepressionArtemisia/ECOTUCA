const site = "https://ecotuca.com.br";
const contact = "contato@ecotuca.com.br";
const logo = `${site}/brand/official/from-manual/png/ecotuca-horizontal-logo-only-from-manual.png`;

type Message = { subject: string; heading: string; label: string; paragraphs: string[]; action?: { label: string; url: string }; protocol?: string; security?: string };

function escapeHtml(text: string) {
  return text.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]!);
}

function render(message: Message) {
  const { subject, heading, label, paragraphs, protocol, security, action } = message;
  const body = paragraphs.map((paragraph) => `<p style="margin:0 0 16px;font-size:16px;line-height:25px;">${escapeHtml(paragraph)}</p>`).join("");
  const reference = protocol ? `<p style="margin:20px 0;padding:14px 16px;background:#F4EBE2;border-radius:8px;font-size:13px;line-height:22px;overflow-wrap:anywhere;"><strong>Protocolo da inscrição</strong><br><span style="font-family:monospace;">${escapeHtml(protocol)}</span></p>` : "";
  const button = action ? `<table role="presentation" cellspacing="0" cellpadding="0" style="margin:22px 0;"><tr><td bgcolor="#FCC224" style="border-radius:8px;"><a href="${escapeHtml(action.url)}" style="display:inline-block;padding:14px 22px;font-size:15px;line-height:20px;font-weight:bold;color:#3A1A16;text-decoration:none;">${escapeHtml(action.label)}</a></td></tr></table>` : "";
  const note = security ? `<p style="margin:16px 0 0;font-size:13px;line-height:21px;color:#634641;">${escapeHtml(security)}</p>` : "";

  const html = `<!doctype html>
<html lang="pt-BR"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(subject)}</title></head>
<body style="margin:0;background:#F4EFEB;color:#3A1A16;font-family:Arial,Helvetica,sans-serif;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#F4EFEB"><tr><td align="center" style="padding:24px 12px;">
<!--[if mso]><table role="presentation" width="600" align="center"><tr><td><![endif]-->
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#FFFCF8" style="max-width:600px;border:1px solid #E8DAD3;border-radius:12px;overflow:hidden;">
<tr><td><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr>
<td width="20%" height="5" bgcolor="#E9635D"></td><td width="20%" bgcolor="#FCC224"></td><td width="20%" bgcolor="#335595"></td><td width="20%" bgcolor="#FE9440"></td><td width="20%" bgcolor="#2ACCB5"></td>
</tr></table></td></tr>
<tr><td style="padding:24px 26px 20px;"><img src="${logo}" width="126" alt="ECOTUCA" style="display:block;width:126px;height:auto;border:0;"></td></tr>
<tr><td style="padding:0 26px 26px;">
<p style="margin:0 0 8px;color:#74524B;font-size:12px;line-height:18px;font-weight:bold;letter-spacing:1.25px;text-transform:uppercase;">${escapeHtml(label)}</p>
<h1 style="margin:0 0 16px;color:#3A1A16;font-size:29px;line-height:34px;">${escapeHtml(heading)}</h1>
${body}${reference}${button}${note}
</td></tr>
<tr><td bgcolor="#3A1A16" style="padding:20px 26px;font-size:13px;line-height:21px;color:#FFF5E8;">
<strong>ECOTUCA</strong> · Escola de Ecoturismo do Complexo do Alemão<br><a href="mailto:${contact}" style="color:#FCC224;">${contact}</a> · <a href="${site}/privacidade" style="color:#FFF5E8;">Privacidade</a>
</td></tr></table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table></body></html>`;
  const text = [heading, ...paragraphs, protocol && `Protocolo da inscrição: ${protocol}`,
    action && `${action.label}: ${action.url}`, security, `ECOTUCA · ${contact}`].filter(Boolean).join("\n\n");
  return { subject, html, text };
}

export const mailSubject = { recovery: "Redefina sua senha na ECOTUCA" };

export function authRecoveryTemplate() {
  return render({
    subject: mailSubject.recovery, label: "Segurança da conta", heading: "Redefina sua senha",
    paragraphs: ["Recebemos uma solicitação para trocar a senha da sua conta. Abra o site para confirmar o pedido e escolher uma nova senha."],
    action: { label: "Criar nova senha", url: `${site}/nova-senha#recovery={{ .TokenHash }}` },
    security: "Se você não fez essa solicitação, ignore esta mensagem. Sua senha só muda após a confirmação no site."
  }).html;
}

export type SignupMailKind = "receipt" | "coordination" | "welcome" | "rejected";

export function signupEmail(kind: SignupMailKind, protocol: string, recoveryHash?: string) {
  if (kind === "receipt") return render({
    subject: "Recebemos sua inscrição na ECOTUCA", label: "Inscrição recebida", heading: "Sua inscrição chegou",
    paragraphs: ["A coordenação da ECOTUCA recebeu sua inscrição. Guarde o protocolo para facilitar o atendimento.", "A equipe vai analisar as informações e enviará os próximos passos para este e-mail."],
    protocol, action: { label: "Conhecer as próximas etapas", url: `${site}/como-funciona` },
    security: "Se você não reconhece esta inscrição, responda a este e-mail para avisar a coordenação."
  });
  if (kind === "coordination") return render({
    subject: "Nova inscrição para analisar | ECOTUCA", label: "Fila de aprovações", heading: "Uma inscrição aguarda análise",
    paragraphs: ["Pessoa inscrita: ECOTUCA_APPLICANT_NAME.", "Perfil: ECOTUCA_APPLICANT_ROLE. Confira a ficha completa no painel da coordenação."],
    protocol, action: { label: "Abrir painel de aprovações", url: `${site}/app/admin/aprovacoes` }
  });
  if (kind === "rejected") return render({
    subject: "Retorno sobre sua inscrição na ECOTUCA", label: "Retorno da coordenação", heading: "Sua inscrição foi analisada",
    paragraphs: ["A coordenação concluiu a análise e sua inscrição não foi aprovada nesta rodada.", "Se tiver dúvidas sobre a decisão ou sobre novas oportunidades, responda a este e-mail com o protocolo."],
    protocol
  });
  if (!recoveryHash || !/^[a-f\d]+$/i.test(recoveryHash)) throw new Error("Invalid activation token");
  return render({
    subject: "Bem-vindo à ECOTUCA | Crie sua senha", label: "Inscrição aprovada", heading: "Seu acesso está pronto",
    paragraphs: ["Sua inscrição foi aprovada pela coordenação. Para entrar na plataforma pela primeira vez, confirme o convite no site e crie sua senha.", "Depois, use este e-mail e a senha criada para entrar. As orientações da turma ficam disponíveis na plataforma ou são enviadas pela coordenação."],
    action: { label: "Ativar meu acesso", url: `${site}/nova-senha#invite=${recoveryHash}` },
    security: "Este link é de uso único. Se ele expirar, use Esqueci minha senha no site com este mesmo endereço de e-mail."
  });
}
