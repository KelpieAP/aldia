# AlDía

[![CI](https://github.com/KelpieAP/aldia/actions/workflows/ci.yml/badge.svg)](https://github.com/KelpieAP/aldia/actions/workflows/ci.yml)

Cobranza automática de mensualidades con **CoDi® Push / QR** vía **pey** y activación instantánea de **Pase QR de acceso** para gimnasios, academias y condominios.

- **Demo en vivo:** https://aldia-apht.onrender.com
- **Video Demo (YouTube):** https://youtu.be/A9Dfuy7R_Jc

<!-- HACKATON-CRITERIA-START -->
## Guía rápida para el Jurado (5 Criterios Oficiales · Hackatón México 2026)

> Cada fila enlaza al segundo exacto del video demo (`0:47`) y al archivo de código en este repositorio:

| Criterio Oficial (Peso) | Segundo en Video | Qué demuestra | Evidencia en Código |
| :--- | :---: | :--- | :--- |
| **1. Uso de CoDi® y API de `pey` (30%)** | [`0:09` Generación QR](https://youtu.be/A9Dfuy7R_Jc?t=9) · [`0:17` Escaneo real](https://youtu.be/A9Dfuy7R_Jc?t=17) | Generación de QR CoDi® real en producción + escaneo en app bancaria | [server/peyClient.ts](server/peyClient.ts) |
| **2. Impacto y relevancia (25%)** | [`0:00` Problema](https://youtu.be/A9Dfuy7R_Jc?t=0) · [`0:25` Ahorro 4.06%](https://youtu.be/A9Dfuy7R_Jc?t=25) | Gimnasios, estudios y clubes automatizan mensualidades con 0% de comisión bancaria | [README.md](README.md) |
| **3. Experiencia y diseño (15%)** | [`0:09` Flujo UX](https://youtu.be/A9Dfuy7R_Jc?t=9) | Padrón en vivo con indicador al corriente, cobro QR/Push en 1 clic y pase QR de acceso | [src/App.tsx](src/App.tsx) |
| **4. Ejecución técnica (15%)** | [`0:25` Webhook e Idempotencia](https://youtu.be/A9Dfuy7R_Jc?t=25) | Webhook HMAC-SHA256, validación de acceso en recepción (`Acceso Permitido`) e idempotencia SQLite | [server/index.ts](server/index.ts) · [server/db.ts](server/db.ts) |
| **5. Originalidad (15%)** | [`0:00` Propuesta](https://youtu.be/A9Dfuy7R_Jc?t=0) · [`0:33` Ventajas](https://youtu.be/A9Dfuy7R_Jc?t=33) | Conecta cobranza recurrente CoDi® directamente con el control de acceso QR en recepción | [src/App.tsx](src/App.tsx) |

## Ventajas clave frente a otras propuestas

- **Demo web en 1 clic (sin descargas ni APKs):** funciona directo en cualquier navegador móvil o de escritorio sin instalar apps.
- **Código 100% abierto y auditable:** frontend + backend completos en GitHub con validación de tipos y build en producción.
- **Uso multi-endpoint real de `pey`:** `POST /codi/qr` + `POST /codi/pn` (Push) + Standard Webhooks HMAC-SHA256.
- **Cobros reales a `$0.01 MXN`:** modo jurado activo en producción para validar con cualquier app bancaria de México.
<!-- HACKATON-CRITERIA-END -->

> **Por qué nace:** Cada inicio de mes, gimnasios de barrio, escuelas y condominios pierden horas cobrando por WhatsApp y revisando capturas de transferencia sin referencia. AlDía automatiza el cobro directo al banco del socio y habilita su credencial digital en segundos.

---

## Qué hace

- **Cobranza en 1 clic (individual o masiva):** envía solicitudes **CoDi Push (`POST /codi/pn`)** o genera **Código QR (`POST /codi/qr`)** desde el padrón de socios con **$0.00 de comisión**.
- **Credencial tipo Wallet + Pase QR vivo:** en cuanto se acredita el pago, la fila pasa a *Al corriente ✓* y la tarjeta del socio cambia de *Acceso restringido* a *Pase activo* con QR propio.
- **Lector de entrada en tiempo real:** valida desde `GET /api/members/:id/validate-access` si el socio tiene acceso permitido o restringido antes de entrar.
- **Portal individual del socio (`?org=...&socio=...`) + vista previa móvil:** muestra al administrador cómo recibe la alerta y su pase el usuario en su celular.
- **Modo Demo `$0.01 MXN` + vista rápida opcional:** permite probar cobros reales de 1 centavo (agregando tu celular en `+ Nuevo socio` o usando QR en cualquier fila) o simular la confirmación en 1 clic.

---

## Seguridad e idempotencia

- **Verificación criptográfica de webhooks:** `POST /api/webhooks/pey` recibe el cuerpo binario antes de `express.json()` para verificar la firma HMAC de **Standard Webhooks** (`standardwebhooks`).
- **Idempotencia atómica en SQLite:** cada transacción confirmada queda registrada en `processed_webhooks`. Los webhooks duplicados regresan `200 OK` sin reactivar ni cobrar dos veces (demostrable en vivo con el botón `Idempotencia`).
- **Privacidad de socios y llaves:** AlDía no guarda contraseñas bancarias ni CLABEs de los socios; `PEY_API_KEY` y `PEY_WEBHOOK_SECRET` se mantienen únicamente en servidor.
- **Sandbox deshabilitado en producción:** `/api/members/:id/sandbox-confirm` devuelve `403 Forbidden` con una API key real. (`/api/members/:id/demo-confirm` corre por separado únicamente como simulación rápida opcional para evaluadores).

---

## Cómo está hecho

```mermaid
flowchart LR
    Admin["🖥️ Consola AlDía / Lector"] -->|"Cobra socio o lote (Push / QR)"| API["⚙️ Express + Node 24"]
    Portal["📱 Portal móvil del Socio"] <-->|"SSE estado + Pase QR"| API
    API <-->|"Padrón + processed_webhooks"| DB[("🗄️ SQLite")]
    API -->|"POST /codi/pn o /codi/qr"| Pey["💳 API de pey"]
    Pey -->|"Notifica al banco del socio"| Banxico["🏦 Red CoDi® Banxico"]
    Pey -->|"Webhook firmado (HMAC)"| Webhook["🔐 POST /api/webhooks/pey"]
    Webhook --> DB
    Webhook -->|"member_paid -> Activa Pase QR"| Admin
    Webhook -->|"member_paid -> Desbloquea acceso"| Portal
```

---

## Un cobro, paso a paso

```mermaid
sequenceDiagram
    actor G as Administrador (Gym)
    participant S as AlDía Server
    participant P as API de pey / CoDi®
    actor M as Socio (Celular)

    G->>S: Clic en "Push" o "QR" en la fila del socio
    S->>P: POST /codi/pn o POST /codi/qr (metadata memberId)
    P-->>S: Devuelve transactionId / qrString
    M->>P: Aprueba el cobro en su app bancaria ($0.01 demo)
    P->>S: POST /api/webhooks/pey (Standard Webhooks)
    S->>S: Verifica HMAC + actualiza a "paid" + genera Pase QR
    S-->>G: SSE member_paid -> Tabla pasa a "Al corriente ✓"
    S-->>M: SSE member_paid -> Credencial QR activa en puerta
```

---

## Lo que sigue (Roadmap)

**Hoy en vivo:** cobranza CoDi® Push/QR individual y masiva, credencial QR automática, lector de entrada en puerta e idempotencia.

1. **Cobranza programada el día 1:** disparo automático de solicitudes CoDi Push cada corte mensual y recordatorio al día 5.
2. **Torniquetes y chapas inteligentes:** conexión directa del endpoint `/validate-access` a relevadores de acceso y lectores QR físicos.
3. **Reportes contables y pólizas:** exportación mensual en Excel/CSV con folio CoDi, fecha exacta de depósito y adeudos.

---

## Documentación de pey

- Documentación oficial: https://docs.pey.mx
- Portal de comercio y webhooks: https://portal.pey.mx
- Portal del Hackatón México 2026: https://pey.build

---

## Textos listos para postular y entregar en `pey.build`

### Descripción del Proyecto (máx. 500 palabras)
**AlDía** es una plataforma de cobranza de mensualidades y control de acceso automático para gimnasios de barrio, academias y condominios en México, integrada en tiempo real con CoDi® mediante el API de pey.

En lugar de perseguir transferencias por WhatsApp y validar capturas de pantalla a mano cada mes, el administrador tiene su padrón de socios (con celular a 10 dígitos) y dispara cobros individuales o masivos en 1 clic mediante **Notificación Push CoDi (`POST /codi/pn`)** o **Código QR (`POST /codi/qr`)**, acreditando el dinero directo a la cuenta del negocio con **$0 comisiones**.

Al confirmarse el pago mediante el webhook verificado con **Standard Webhooks** e **idempotencia atómica** en servidor (evitando conciliar dos veces el mismo cargo), la fila del socio cambia automáticamente a **"Al corriente ✓"**, se activa su **Pase QR digital** y el **lector de entrada** cambia de *"Acceso restringido"* a *"Acceso permitido"*.

### Instrucciones para probar el Proyecto (máx. 1000 palabras)
*(Nota: Si la demo está alojada en plan gratuito, la primera carga puede tardar ~25 segundos mientras despierta el servidor).*
1. Abre el enlace público de **AlDía** (no requiere cuenta ni inicio de sesión).
2. En la barra lateral izquierda puedes alternar entre 3 negocios de ejemplo (*Gym Fuerza Barrio*, *Academia Ritmo & Danza* y *Condominio Parque Sur*) y activar/desactivar el **Modo Demo $0.01 MXN** para probar pagos reales con un centavo.
3. **Para probar con Push CoDi en tu propio celular:** haz clic en **"+ Nuevo socio"**, ingresa tu nombre y tu número celular de 10 dígitos (con CoDi activo en tu app bancaria), y presiona **"Push"** o **"Enviar cobro Push al celular"**.
4. **Para probar con QR sin ingresar teléfono (o simular rápido):** haz clic en **"QR"** en cualquier socio pendiente, escanea el código desde tu app bancaria o usa el botón opcional **"Simular pago (vista rápida)"**.
5. Una vez confirmado el pago, abre el panel del socio y haz clic en **"Escanear entrada"** en el lector de puerta para comprobar la activación instantánea del Pase QR.

### Declaración de componentes previos y de terceros (Sección 9)
Todo el desarrollo funcional y la integración con el API de pey se construyeron durante el Periodo de Construcción del Hackatón México 2026 utilizando librerías open-source estándar (`react`, `express`, `tailwindcss`, `lucide-react`, `qrcode`, `standardwebhooks`, `node:sqlite`). No hay componentes propietarios previos.

---

## Autoría

Proyecto desarrollado para el **Hackatón México 2026** — creado por **Kelpie Alcalá**.
