import { authRecoveryTemplate, mailSubject, signupEmail } from "../lib/mail/templates";

const marker = "ECOTUCA_APPLICATION_PROTOCOL";
const activationToken = "abcedf1234567890abcedf1234567890";
const welcome = signupEmail("welcome", marker, activationToken);
process.stdout.write(JSON.stringify({
  recovery: { html: authRecoveryTemplate(), subject: mailSubject.recovery },
  receipt: signupEmail("receipt", marker),
  coordination: signupEmail("coordination", marker),
  rejected: signupEmail("rejected", marker),
  welcome: Object.fromEntries(Object.entries(welcome).map(([key, value]) => [key, value.replaceAll(activationToken, "ECOTUCA_ACTIVATION_HASH")]))
}));
