// Davet e-postası. Uygulama bir davet oluşturduktan hemen sonra bu fonksiyonu çağırır;
// fonksiyon davetin gerçekten çağıranın olduğunu ve daha önce gönderilmediğini doğrular,
// davet edilenin e-posta adresini sunucuda bulur ve Gmail üzerinden bir e-posta yollar.
// Adresler istemciye hiç gitmez.
//
// Gerekli gizli değerler (Supabase → Edge Functions → Secrets):
//   GMAIL_USER          Gönderen Gmail adresi, ör. adiniz@gmail.com
//   GMAIL_APP_PASSWORD  Google hesabında oluşturulan 16 haneli uygulama şifresi (normal şifre değil)
//   SITE_URL            E-postadaki bağlantı, ör. https://efeberkkaradol.github.io/what-to-do/
//
// Supabase fonksiyonlarında 25 ve 587 portları kapalı; Gmail'e 465 (SSL) üzerinden bağlanılır.
import { createClient } from 'npm:@supabase/supabase-js@2'
import nodemailer from 'npm:nodemailer@6'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

const escape = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'method' }, 405)

  const url = Deno.env.get('SUPABASE_URL')!
  const anon = Deno.env.get('SUPABASE_ANON_KEY')!
  const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  const gmailUser = Deno.env.get('GMAIL_USER')
  const gmailPass = Deno.env.get('GMAIL_APP_PASSWORD')?.replace(/\s/g, '')
  const site = Deno.env.get('SITE_URL') ?? ''
  if (!gmailUser || !gmailPass) return json({ sent: false, reason: 'not-configured' })

  const authHeader = req.headers.get('Authorization') ?? ''
  const asUser = createClient(url, anon, { global: { headers: { Authorization: authHeader } } })
  const { data: userData } = await asUser.auth.getUser()
  const user = userData.user
  if (!user) return json({ error: 'auth' }, 401)

  let invitationId = ''
  try {
    invitationId = String((await req.json()).invitation ?? '')
  } catch {
    return json({ error: 'body' }, 400)
  }

  const admin = createClient(url, service, { auth: { persistSession: false } })

  // Önce işaretle, sonra gönder: aynı davet için iki e-posta gitmez.
  const { data: claimed } = await admin
    .from('invitations')
    .update({ emailed_at: new Date().toISOString() })
    .eq('id', invitationId)
    .eq('from_user', user.id)
    .eq('status', 'pending')
    .is('emailed_at', null)
    .select('to_user')
    .maybeSingle()
  if (!claimed) return json({ sent: false, reason: 'not-eligible' })

  const [{ data: sender }, { data: target }] = await Promise.all([
    admin.from('profiles').select('name, code').eq('id', user.id).single(),
    admin.auth.admin.getUserById(claimed.to_user),
  ])
  const to = target.user?.email
  if (!to) return json({ sent: false, reason: 'no-address' })

  const plainName = sender?.name?.trim() || 'Biri'
  const who = escape(plainName)
  const code = escape(sender?.code ?? '')
  const link = site ? `${site.replace(/#.*$/, '')}#/ayarlar` : ''
  const html = `
    <div style="font-family:Inter,Arial,sans-serif;font-size:15px;line-height:1.5;color:#111">
      <p><b>${who}</b> (kod: ${code}) seni Etkinlik Fikrim'de eşleşmeye davet etti.</p>
      <p>Kabul edersen listeleriniz birleşir; ne yapacağınıza birlikte karar verirsiniz.</p>
      ${link ? `<p><a href="${escape(link)}">Daveti Etkinlik Fikrim'de gör</a></p>` : ''}
      <p style="color:#777;font-size:13px">Bu daveti beklemiyorsan e-postayı yok sayabilirsin; sen kabul etmedikçe bir şey değişmez.</p>
    </div>`
  const text = `${plainName} (kod: ${sender?.code ?? ''}) seni Etkinlik Fikrim'de eşleşmeye davet etti.\n` +
    `Kabul edersen listeleriniz birleşir.${link ? `\n\nDaveti gör: ${link}` : ''}`

  try {
    const transport = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: { user: gmailUser, pass: gmailPass },
    })
    await transport.sendMail({
      from: `Etkinlik Fikrim <${gmailUser}>`,
      to,
      subject: `${plainName} seni Etkinlik Fikrim'e davet etti`,
      text,
      html,
    })
  } catch (err) {
    console.error('gmail', (err as Error).message)
    // Gönderilemediyse işareti geri al; davet uygulamada yine görünür.
    await admin.from('invitations').update({ emailed_at: null }).eq('id', invitationId)
    return json({ sent: false, reason: 'provider' })
  }
  return json({ sent: true })
})
