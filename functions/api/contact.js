// Sends the contact form to my inbox. Cloudflare Pages runs this at /api/contact.
// It needs one secret in the Pages settings: RESEND_API_KEY.
const INBOX = 'contact.raza.dev@gmail.com';
const answer = (status, ok) => Response.json({ok}, {status, headers: {'Cache-Control': 'no-store'}});
const line = v => String(v ?? '').replace(/\s+/g, ' ').trim();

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

  try {
    const sent = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json'},
      body: JSON.stringify({
        from: 'Website <onboarding@resend.dev>',
        to: [INBOX],
        reply_to: email,
        subject: `Website message from ${name}`,
        text: `${about}\n\n${name}\n${email}`,
      }),
    });
    return sent.ok ? answer(200, true) : answer(502, false);
  } catch { return answer(502, false); }
}
