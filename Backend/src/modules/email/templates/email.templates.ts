const shell = (title: string, body: string) =>
  `<!doctype html><html><body style="font-family:Arial;color:#222"><h2>${title}</h2>${body}<p>GrillQ</p></body></html>`;
export const loginOtpTemplate = (otp: string, minutes: number) => ({
  subject: 'Your GrillQ login code',
  text: `Your GrillQ code is ${otp}. It expires in ${minutes} minutes. Never share this code. If this was not you, ignore this email.`,
  html: shell(
    'Confirm your GrillQ login',
    `<p>Your code is <strong style="font-size:24px">${otp}</strong>.</p><p>It expires in ${minutes} minutes. Never share it.</p>`,
  ),
});
export const passwordResetTemplate = (url: string, minutes: number) => ({
  subject: 'Reset your GrillQ password',
  text: `Reset your password within ${minutes} minutes: ${url}. Ignore this email if you did not request it.`,
  html: shell(
    'Reset your password',
    `<p><a href="${url}">Reset password</a> within ${minutes} minutes.</p><p>Ignore this email if you did not request it.</p>`,
  ),
});
export const activationTemplate = (
  business: string,
  url: string,
  hours: number,
) => ({
  subject: 'Activate your GrillQ account',
  text: `Welcome to ${business}. Activate within ${hours} hours: ${url}`,
  html: shell(
    'Welcome to GrillQ',
    `<p>You have been invited to ${business}.</p><p><a href="${url}">Activate account</a> within ${hours} hours.</p>`,
  ),
});
export const passwordChangedTemplate = () => ({
  subject: 'Your GrillQ password was changed',
  text: 'Your GrillQ password was changed. Contact support immediately if this was not you.',
  html: shell(
    'Password changed',
    '<p>Your password was changed. Contact support immediately if this was not you.</p>',
  ),
});
