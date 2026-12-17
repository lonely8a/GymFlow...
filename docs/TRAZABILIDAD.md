# Trazabilidad tesis → código

## Requerimientos funcionales

| RF | Descripción | Implementación |
|---|---|---|
| RF-01 | Autenticación JWT + roles | `server/src/routes/auth.js`, `middleware/auth.js` (RBAC: admin, recepcionista, socio) |
| RF-02 | CRUD de socios, validación DNI/CE/RUC | `routes/socios.js`, `lib/dominio.js#validarDocumento` (RUC con dígito verificador) |
| RF-03 | Planes y membresías, vencimiento, renovación, congelamiento | `routes/planes.js`, `routes/membresias.js`, `lib/dominio.js#calcularVencimiento` |
| RF-04 | Pagos Yape/Plin/transferencia/efectivo con código y verificación | `routes/pagos.js`; índice único `pagos_codigo_uq` impide reutilizar un código |
| RF-05 | QR por socio y validación en la entrada | `routes/acceso.js`, `client/src/pages/Acceso.jsx` (cámara + ingreso manual) |
| RF-06 | Agente conversacional con derivación | `lib/agente.js`, `routes/agente.js` (LLM + respaldo por reglas) |
| RF-07 | Recordatorios antes/después del vencimiento | `routes/cron.js` (3 días antes, hoy, +1 y +7 días) |
| RF-08 | Reportes de morosidad, ingresos, asistencia | `routes/reportes.js` |
| RF-09 | Exportación PDF/XLSX/CSV | `client/src/lib/export.js` (jsPDF, SheetJS) + comprobante de pago PDF |
| RF-10 | Dashboard de KPIs | `routes/dashboard.js`, `pages/Dashboard.jsx` (Recharts, organizado en pestañas Resumen / Finanzas / Asistencia / Socios) |
| RF-11 | Portal del cliente: acceso con DNI, QR, horas de ingreso, membresía y pagos | `routes/auth.js#login-socio`, `routes/miCuenta.js`, `lib/portal.js` (+ `tests/portal.test.js`), `pages/Login.jsx`, `pages/MiCuenta.jsx`; la ficha del socio y Control de acceso reutilizan `components/Ingresos.jsx` |

## Requerimientos no funcionales

| RNF | Cómo se atiende | Cómo medirlo |
|---|---|---|
| RNF-01 < 500 ms | Consultas indexadas, dashboard en una sola llamada con `Promise.all` | JMeter/k6 contra `/api/dashboard/kpis` y `/api/socios` |
| RNF-02 Seguridad | bcrypt, HTTPS (Vercel), Helmet, CORS restringido, rate limit en login y agente, RLS en Supabase, consultas parametrizadas, validación Zod | Revisión OWASP ASVS básica; pruebas de roles (un socio no puede llamar a `/api/socios`) |
| RNF-03 99.5 % | Serverless + base administrada | UptimeRobot (gratis) sobre `/api/health`; considerar la pausa de Supabase Free |
| RNF-04 Usabilidad | Responsive (Tailwind), PWA instalable | Cuestionario SUS a usuarios reales |
| RNF-05 Escalabilidad | `gimnasio_id` en todas las tablas y en el JWT; sedes | Crear un 2.º gimnasio sin cambiar código |

## Indicadores de la tesis que el sistema registra

- Tiempo de validación de ingreso: `asistencias.validacion_ms`.
- Tasa de resolución autónoma del agente: `GET /api/agente/metricas`.
- Morosidad, ingresos, retención: dashboard y reportes.
- Tiempos de registro/cobro y de generación de reportes: se miden con **fichas de observación** (cronómetro), como indica la tesis, antes y después del sistema.

## Reglas de negocio implementadas (para explicar en la sustentación)

- El día de inicio cuenta: plan de 30 días iniciado el 1 vence el 30.
- Una renovación empieza al día siguiente del vencimiento de la membresía vigente.
- Una membresía queda **pendiente** hasta que los pagos verificados cubran el precio pactado (admite pagos parciales).
- Pagos en efectivo se verifican al instante; Yape/Plin/transferencia quedan pendientes hasta revisión.
- Congelar pausa la membresía; al descongelar, el vencimiento se extiende por los días congelados.
- Moroso = socio activo cuya última membresía venció. Quien lleva más de 45 días vencido se considera baja en los datos demo.
- El escaneo repetido del mismo QR en menos de 2 minutos no duplica la asistencia.

## Pruebas sugeridas para el Capítulo IV

1. **Unitarias**: `npm test` en `server` (ampliar con casos de membresías y pagos usando una base de pruebas en Supabase).
2. **Integración**: Postman/Newman o Jest + Supertest sobre una base de pruebas.
3. **Rendimiento**: k6/JMeter, 50–100 usuarios virtuales.
4. **Seguridad**: intentos con rol equivocado, token expirado, inyección SQL en búsquedas, código de operación duplicado.
5. **Usabilidad**: SUS a los 12 colaboradores del piloto.

## Limitaciones conocidas

- No hay subida de capturas de comprobantes (se registra el código de operación). Extensión natural: Supabase Storage (1 GB gratis).
- La verificación de Yape/Plin es **manual asistida** (no existe API pública gratuita para consultar operaciones), igual que la verificación semiautomática QRIS de Trisudarmo et al. (2026).
- El comprobante PDF es interno y no reemplaza una boleta/factura electrónica SUNAT.
- Los recordatorios se envían con un clic por WhatsApp; no hay envío masivo automático.
- `xlsx` (SheetJS) de npm solo se usa para **escribir** archivos; no se leen archivos subidos por usuarios.
