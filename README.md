# GymFlow — Sistema web de gestión para gimnasios MYPE

Implementación del proyecto de la tesis **"GymFlow Perú S.A.C."** (Instituto Khipu, Cusco, 2026): aplicación web con CRUD de socios, membresías, pagos Yape/Plin, acceso por QR, agente conversacional, recordatorios, reportes exportables y dashboard de KPIs.

## Stack (el de la tesis, 100 % gratuito)

| Capa | Tecnología | Dónde corre (gratis) |
|---|---|---|
| Frontend SPA + PWA | React 18, Vite, Tailwind CSS, Recharts, jsPDF, SheetJS, qrcode.react, html5-qrcode | Vercel (Hobby) |
| Backend API REST | Node.js 20 + Express, JWT, bcrypt (bcryptjs), Zod, Helmet, rate limit | Vercel (funciones serverless) |
| Base de datos | PostgreSQL 15+ | Supabase (plan Free) |
| Agente (NLP/LLM) | API compatible con OpenAI (Gemini gratis en Google AI Studio) + respaldo por reglas | Google AI Studio |
| Recordatorios | Vercel Cron (1 vez al día) | Vercel |
| CI/CD | GitHub Actions + despliegue automático de Vercel | GitHub |

> La tesis menciona OpenAI/Dialogflow y AWS/Render. Aquí se usa un endpoint compatible con OpenAI (se puede cambiar a OpenAI con solo 3 variables) y Vercel para el backend porque Render gratis "duerme" el servicio y AWS no es gratuito de forma permanente. Justifícalo así en el capítulo de arquitectura.

## Estructura

```
gymflow/
├─ supabase/001_schema.sql   Esquema, índices, vista y RLS (ejecutar en el SQL Editor)
├─ server/                   API Express (api/index.js es el handler de Vercel)
│  ├─ src/lib/dominio.js     Reglas de negocio puras + pruebas Jest (tests/)
│  ├─ src/routes/            auth, socios, planes, membresias, pagos, acceso, agente,
│  │                         notificaciones, reportes, dashboard, cron, miCuenta
│  └─ scripts/seed.js        Datos DEMO (144 socios, pagos, asistencias)
├─ client/                   React SPA/PWA
└─ docs/TRAZABILIDAD.md      RF/RNF → código, pruebas a ejecutar, límites conocidos
```

## 1. Base de datos en Supabase

1. Crea una cuenta en supabase.com → **New project** (elige región cercana, p. ej. São Paulo; guarda la contraseña de la base de datos).
2. **SQL Editor → New query**, pega todo `supabase/001_schema.sql` y ejecuta **una sola vez**.
3. Pulsa **Connect** (arriba) → pestaña *Connection string* → modo **Transaction pooler** (puerto 6543). Copia la URL y reemplaza `[YOUR-PASSWORD]`. Esa es tu `DATABASE_URL`.

El esquema activa **RLS sin políticas**: la clave pública (anon) de Supabase no puede leer nada; solo el backend accede. No uses la anon key en el frontend.

## 2. Probar en tu PC

Requisitos: Node.js 20+ y Git.

```bash
# API
cd server
cp .env.example .env        # completa DATABASE_URL, JWT_SECRET y CRON_SECRET
npm install
npm test                    # pruebas unitarias (Jest)
npm run seed                # datos de demostración
npm run dev                 # http://localhost:3000/api/health

# Web (otra terminal)
cd client
cp .env.example .env
npm install
npm run dev                 # http://localhost:5173
```

Para generar secretos: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`

Cuentas demo creadas por el seed (**cámbialas** antes de usar con datos reales):

| Rol | Correo | Contraseña |
|---|---|---|
| Administrador | admin@gymflow.pe | Admin2026! |
| Recepcionista | recepcion@gymflow.pe | Recepcion2026! |
| Socio | socio@gymflow.pe | Socio2026! |

### Dos modos de inicio de sesión

La pantalla de ingreso tiene dos pestañas:

- **Soy cliente**: el socio entra **solo con su DNI** (ya está en la base de datos). Ve su QR de ingreso, su membresía con barra de avance, su calendario de asistencia y el **historial de ingresos con la hora exacta** en que su QR fue validado, además de su hora habitual y su constancia semanal. La sesión es de solo lectura sobre sus propios datos y dura 4 horas.
- **Administrador**: correo y contraseña (administrador y recepcionista).

Para probar el acceso de clientes necesitas DNI que existan en tu base. Desde `server/` ejecuta:

```bash
npm run demo:dni      # lista hasta 3 DNI por estado de membresía (vigente, vencida, etc.)
```

> **Seguridad del acceso por DNI:** el DNI no es un dato secreto, así que este acceso protege menos que una contraseña. Para limitar el riesgo, el endpoint tiene límite de 10 intentos cada 15 minutos por IP, el DNI se muestra enmascarado en pantalla, no se muestran teléfono ni correo y el socio no puede modificar nada. Si el gimnasio piloto lo exige, se puede reforzar pidiendo además la fecha de nacimiento o un PIN de 4 dígitos. Justifica esta decisión en la tesis como un equilibrio entre facilidad de uso y seguridad.

### Inscripción de nuevos socios por WhatsApp

En la pantalla de ingreso, el botón **Quiero inscribirme** abre un formulario corto (nombre, DNI y celular opcionales) y redirige al WhatsApp del administrador (994 796 610) con el mensaje ya escrito. El administrador lo inscribe en **Socios**, registra su membresía y pago, y le envía por WhatsApp su QR y sus datos. Desde ese momento el cliente entra con su DNI.
Para cambiar el número sin tocar el código, define `VITE_WHATSAPP_REGISTRO` (9 dígitos) en las variables de entorno del proyecto **frontend** en Vercel y vuelve a desplegar.

### Gráficos circulares

Reportes (morosidad, ingresos y asistencia) y Socios muestran gráficos de dona con porcentajes. En Socios, tocar una porción filtra la lista por ese estado de membresía.

## 3. Subir a GitHub (trabajo en pareja)

```bash
git init && git add . && git commit -m "feat: proyecto base GymFlow"
git branch -M main
git remote add origin https://github.com/TU_USUARIO/gymflow.git
git push -u origin main
```

Flujo sugerido para los dos: rama `main` protegida, una rama por tarea (`feat/pagos`, `feat/reportes`), Pull Request revisado por el compañero, y un *Project* de GitHub con un tablero por Sprint (los de la tesis, 0 a 5). El CI (`.github/workflows/ci.yml`) corre pruebas y build en cada PR.

## 4. Desplegar en Vercel (2 proyectos desde el mismo repo)

**Backend** — Vercel → *Add New Project* → importa el repo → **Root Directory: `server`** → Framework: *Other*. Variables de entorno:

| Variable | Valor |
|---|---|
| `DATABASE_URL` | cadena del Transaction pooler |
| `JWT_SECRET`, `CRON_SECRET` | cadenas aleatorias largas |
| `CORS_ORIGIN` | URL del frontend (la pones después del paso siguiente) |
| `LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL` | ver sección 5 (opcional) |

Comprueba `https://TU-API.vercel.app/api/health`.

**Frontend** — otro proyecto, **Root Directory: `client`**, Framework: *Vite*. Variable: `VITE_API_URL=https://TU-API.vercel.app/api`.

Vuelve al backend, pon `CORS_ORIGIN=https://TU-WEB.vercel.app` y haz *Redeploy*. Luego carga los datos demo una vez desde tu PC apuntando `DATABASE_URL` a Supabase (`npm run seed`).

## 5. Agente conversacional

1. Entra a **Google AI Studio** (aistudio.google.com) → *Get API key*.
2. Variables del backend: `LLM_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai`, `LLM_API_KEY=<tu clave>`, `LLM_MODEL=<un modelo Flash que figure en AI Studio>` (los nombres cambian; copia el vigente).
3. Si no configuras nada, el agente responde con **reglas por palabras clave** (horarios, planes, pagos, vencimiento) y deriva al administrador lo que no entiende. También es el respaldo automático si el LLM falla o se acaba la cuota gratuita.

El agente solo recibe el contexto del gimnasio y los datos del socio que escribe; no ejecuta acciones, así que un intento de *prompt injection* no puede modificar datos.

## 6. Límites del plan gratuito (importante para la sustentación)

- **Supabase Free**: 500 MB por proyecto, 2 proyectos activos, y **se pausa tras 1 semana sin actividad** (se reactiva desde el panel). El cron diario genera consultas a la base y ayuda a evitarlo, pero verifica antes de sustentar.
- **Vercel Hobby**: el cron corre **una vez al día** (el envío puede caer en cualquier minuto de esa hora; configurado a las 8:00 a. m. Lima) y el plan es para uso personal/no comercial; revisa sus términos si el piloto pasa a producción comercial.
- **WhatsApp**: la API oficial es de pago. El sistema genera el mensaje y abre `wa.me` con un clic (el recepcionista lo envía). Es honesto decirlo así en la tesis.
- **Backups**: el plan Free no incluye backups automáticos. Para cumplir el "respaldo diario" de la tesis, exporta con `pg_dump` o programa un GitHub Action semanal.

## 7. Qué debes hacer tú (no puedo hacerlo por ustedes)

1. **Medir de verdad** el pretest/postest, SUS, tiempos y precisión del agente. Los datos del seed son sintéticos y **no sirven como resultados de la tesis**; el propio documento indica que las cifras del Cap. IV son ejemplos a reemplazar.
2. Cobertura y tiempos de respuesta: `npm test` entrega la cobertura real; para la API usen JMeter o k6 contra el despliegue.
3. Ley 29733: agreguen aviso de privacidad y consentimiento al registrar socios, y no usen datos reales sin autorización del gimnasio piloto.
4. Reemplacen los números de Yape/Plin, RUC y dirección del seed por los del gimnasio piloto.
