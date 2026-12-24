// Sends the contact form to my inbox. Cloudflare Pages runs this at /api/contact.
// It needs one secret in the Pages settings: RESEND_API_KEY.
const INBOX = 'contact.raza.dev@gmail.com';
const answer = (status, ok) => Response.json({ok}, {status, headers: {'Cache-Control': 'no-store'}});
const line = v => String(v ?? '').replace(/\s+/g, ' ').trim();

const safe = v => v.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

// The email itself. Mail apps only trust tables and inline styles. The header is one
// picture because Gmail's dark mode recolours backgrounds but leaves pictures alone.
export function letter({name, email, about, site, when}) {
  const font = "font-family:'IBM Plex Sans',-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
  const reply = `mailto:${encodeURIComponent(email).replace('%40', '@')}?subject=${encodeURIComponent('Re: Your enquiry')}`;
  return `<!doctype html><html lang="en"><body style="margin:0;padding:0;background:#f4f7fc">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f7fc"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border:1px solid #dde4f0;border-radius:14px;overflow:hidden">
<tr><td style="padding:0;line-height:0"><img src="${site}/img/email-header.png" width="600" alt="RAZA" style="display:block;width:100%;height:auto;border:0"></td></tr>
<tr><td style="padding:32px 32px 0;${font}">
<p style="margin:0 0 6px;font-size:14px;font-weight:600;color:#1f4fa8">New enquiry</p>
<h1 style="margin:0 0 4px;font-size:26px;line-height:1.25;font-weight:600;color:#16203a">${safe(name)}</h1>
<p style="margin:0;font-size:16px"><a href="${safe(reply)}" style="color:#1f4fa8">${safe(email)}</a></p>
</td></tr>
<tr><td style="padding:24px 32px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="background:#f4f7fc;border-left:3px solid #1f4fa8;border-radius:6px;padding:18px 20px;${font};font-size:16px;line-height:1.6;color:#16203a;word-break:break-word">${safe(about).replace(/\r?\n/g, '<br>')}</td></tr></table></td></tr>
<tr><td style="padding:24px 32px 32px"><a href="${safe(reply)}" style="display:inline-block;background:#1f4fa8;color:#ffffff;text-decoration:none;border-radius:8px;padding:13px 24px;${font};font-size:16px;font-weight:600">Reply by email</a></td></tr>
<tr><td style="border-top:1px solid #dde4f0;padding:18px 32px;${font};font-size:13px;line-height:1.5;color:#5b6880">Sent from the contact form on <a href="${site}/contact/" style="color:#5b6880">${site.replace('https://', '')}</a><br>${when}</td></tr>
</table></td></tr></table></body></html>`;
}

export async function onRequestPost({request, env}) {
  if (request.headers.get('Origin') != new URL(request.url).origin) return answer(403, false);
  if (Number(request.headers.get('Content-Length')) > 20000) return answer(413, false);
  let form;
  try { form = await request.json(); } catch { return answer(400, false); }
  if (!form || typeof form != 'object') return answer(400, false);

  // People never see this field. Bots fill it in, and get a polite nothing.
  if (form.website) return answer(200, true);

  const name = line(form.name), email = line(form.email), about = String(form.about ?? '').trim();
  if (!name || name.length > 100 || email.length > 200 || !/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(email) || !about || about.length > 5000) return answer(400, false);
  if (!env.RESEND_API_KEY) return answer(503, false);

  const when = new Date().toUTCString().replace(/:\d\d GMT/, ' UTC');
  try {
    const sent = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json'},
      body: JSON.stringify({
        from: 'RAZA Website <onboarding@resend.dev>',
        to: [INBOX],
        reply_to: email,
        subject: `New enquiry from ${name}`,
        text: `${about}\n\n${name}\n${email}`,
        html: letter({name, email, about, site: new URL(request.url).origin, when}),
      }),
    });
    return sent.ok ? answer(200, true) : answer(502, false);
  } catch { return answer(502, false); }
}
