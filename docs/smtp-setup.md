# Configurar SMTP custom para emails de Auth

**Quién lo hace:** un administrador con acceso al panel de Supabase y a un proveedor de email transaccional.

**Por qué:** sin custom SMTP, los emails de invitación llegan desde `noreply@mail.app.supabase.io`, rate-limited a **4 emails/hora** (plan free). Eso es inaceptable para venta real: el cliente cree que es spam y el rate-limit te frena cualquier demo con 5+ técnicos.

**Tiempo estimado:** 10 minutos.

---

## Recomendación: Resend (free tier)

100 emails/día gratis, sin tarjeta de crédito. Ideal para early-stage. Cuando crezcas: $20/mes por 50 000 emails.

Alternativas equivalentes: SendGrid, Postmark, Brevo. Las instrucciones de SMTP son las mismas, solo cambian las credenciales.

---

## 1. Verifica un dominio en Resend

1. Regístrate en [resend.com](https://resend.com) con tu email corporativo (`you@yourdomain.com`).
2. **Domains** → **Add Domain**.
3. Introduce el dominio que quieras usar como remitente (`yourdomain.com`).
4. Resend te dará 3-4 registros DNS (SPF, DKIM, opcional DMARC). Añádelos en el panel del registrador del dominio (Cloudflare, Namecheap, GoDaddy, etc.).
5. Vuelve a Resend y pulsa **Verify Domain**. Suele tardar 5-15 minutos en propagar. Verde = listo.

## 2. Genera una API Key de Resend

1. **API Keys** → **Create API Key**.
2. Nombre: `ofisat-supabase-prod`.
3. Permiso: **Full access** (suficiente, no necesitas restringir).
4. Copia la key (`re_xxxxxxx`). **Solo se enseña una vez.**

## 3. Configura SMTP en Supabase

1. Ve a tu proyecto de Supabase → **Authentication** → **SMTP Settings**.
2. Activa **Enable Custom SMTP**.
3. Rellena:
   - **Host:** `smtp.resend.com`
   - **Port:** `587` (STARTTLS, recomendado por Resend). Si tu región
     de Supabase muestra warnings de timeouts, alternativa: `465`
     (TLS implícito).
   - **Username:** `resend` (texto literal, no tu email).
   - **Password:** la API key `re_xxxxxxx` que generaste.
   - **Sender email:** `no-reply@yourdomain.com` (subdominio verificado).
   - **Sender name:** `OFISAT`
4. **Save**.
5. **Send test email** desde Supabase para verificar. Tu inbox debe recibir el email en menos de 30s.

## 4. Personaliza los templates (opcional pero recomendado)

**Authentication** → **Email Templates**. Edita al menos:

- **Invite user**: el email que recibe un nuevo técnico cuando le invita un admin. Por defecto dice "You have been invited". Cámbialo a algo como:
  ```
  Hola {{ .Email }},
  
  Te han invitado a unirte a OFISAT — la plataforma de gestión de avisos
  que usa tu empresa.
  
  Haz clic aquí para crear tu contraseña: {{ .ConfirmationURL }}
  
  Si no esperabas este email, ignóralo.
  
  El equipo de OFISAT
  ```

- **Confirm signup** y **Reset password**: misma idea, en español, branded.

## 5. Verifica end-to-end

1. Desde la app, ve a `/tecnicos` como admin → "Invitar miembro".
2. Invita a una dirección tuya distinta (gmail personal, p.ej.).
3. En segundos debes recibir el email **desde** `no-reply@ofimaticbaix.com` **con** el texto que pusiste.
4. Click en el magic link → te lleva a OFISAT, te pide fijar contraseña, te loguea.

## Si algo falla

- **DNS no verifica:** espera 15 min más, comprueba el TLD del registro. Resend tiene un debugger gráfico.
- **Test email no llega:** revisa que Username sea literal `resend` (no tu email). Revisa spam.
- **Rate limit aún en 4/h tras configurar:** verifica que **Enable Custom SMTP** está en ON y que has hecho **Save**. Si tras eso sigue rate-limited, abre un ticket en Supabase Support.

## Cuando crezcas

Cambiar de plan en Resend es un click. Cuando vayas a >100 emails/día, vete a "Domains" → confirma que el dominio sigue verde (DKIM rotation a veces invalida) → upgrade en Resend a $20/mes. No requiere reconfigurar nada en Supabase.
