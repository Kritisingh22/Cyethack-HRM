'use strict';

module.exports = function redactSensitive(value) {
  let text = String(value || '');
  const secrets = Object.entries(process.env)
    .filter(([name, secret]) =>
      secret &&
      /SECRET|PASSWORD|TOKEN|ACCESS_KEY|PRIVATE_KEY|R2_BUCKET|R2_ACCOUNT_ID/i.test(name),
    )
    .map(([, secret]) => secret)
    .sort((a, b) => b.length - a.length);
  for (const secret of secrets) text = text.split(secret).join('[REDACTED]');
  return text
    .replace(/\bBearer\s+[A-Za-z0-9._~+/-]+=*/gi, 'Bearer [REDACTED]')
    .replace(/(X-Amz-(?:Credential|Signature)=)[^&\s]+/gi, '$1[REDACTED]')
    .replace(/(mongodb(?:\+srv)?:\/\/)[^@/\s]+@/gi, '$1[REDACTED]@')
    .replace(/\b(?:documents|hrm|checks|uploads)\/[A-Za-z0-9._/-]+/g, '[REDACTED_KEY]')
    .replace(/\b[a-f0-9]{64}\b/gi, '[REDACTED]');
};
