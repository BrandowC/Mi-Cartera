# Mi Cartera

App para manejar préstamos y cobros: clientes, cuotas, abonos, renovaciones, mora, un inicio con gráficas, Excel y la plata que te prestan a ti.

- Los préstamos quedan **solo en el celular** y funcionan sin internet.
- El **servidor** (carpeta `servidor/`) solo guarda las cuentas: correo y contraseña cifrada. También lee las fotos al importar clientes.

Hecha con Expo (SDK 58), React Native, TypeScript, Expo Router, expo-sqlite y Zustand. Servidor con Node, Express, JWT y PostgreSQL (Neon).

## Publicar la PWA (Neon + Gmail + Render)

Ninguna clave va en el código ni en GitHub: solo en las variables de entorno de Render.

1. **Neon** (<https://neon.tech>): crea un proyecto en la región *AWS US East (N. Virginia)*. En *Connect*, activa *Connection pooling* y copia la cadena `postgresql://...`. Esa es `DATABASE_URL`. Las tablas se crean solas al arrancar el servidor.
2. **Gmail**: en <https://script.google.com> crea un proyecto y pega `servidor/correo-gmail.gs`. En *Configuración del proyecto > Propiedades de la secuencia de comandos* agrega `CLAVE` con un texto largo inventado. Luego *Implementar > Nueva implementación > Aplicación web*, ejecutar como *Yo* y acceso *Cualquier persona*. Autoriza y copia la dirección que termina en `/exec`.
3. **Render** (<https://render.com>): *New + > Blueprint* y elige este repositorio. Llena `DATABASE_URL`, `GMAIL_SCRIPT_URL` (la dirección `/exec`) y `GMAIL_SCRIPT_CLAVE` (la misma `CLAVE`). Deja `ORIGENES` y `EXPO_PUBLIC_API_URL` para el paso 4.
4. Cuando existan las dos direcciones: en *mi-cartera-api* pon `ORIGENES` = dirección de la app, y en *mi-cartera* pon `EXPO_PUBLIC_API_URL` = dirección de la API (ambas con `https://` y sin `/` al final). En la app usa *Manual Deploy > Deploy latest commit* para que tome el valor.
5. En el celular abre la dirección de la app. Android: menú > *Instalar app*. iPhone: Safari > Compartir > *Agregar a inicio*.

### Avisos de cobro en la PWA
Se activan en *Ajustes > Recordatorios* con la app **instalada** (iPhone: iOS 16.4 o superior). El servidor los envía a su hora, pero en el plan gratis se duerme: crea en <https://cron-job.org> una tarea cada 10 minutos hacia `https://TU-API.onrender.com/avisos/revisar`. En Neon queda solo el texto del aviso (cantidad y valor de los cobros), no los clientes. Cada préstamo puede tener su hora de cobro (los demás usan la general) y también avisa el día en que toca pagar el interés de la plata prestada.

Plan gratis: el servidor se duerme tras 15 minutos sin uso y el primer ingreso puede tardar cerca de un minuto.

## 0. Encender el servidor (necesario para entrar la primera vez)

En una ventana de PowerShell:

```powershell
cd "D:\Datos\Documents\TRABAJO DE BRANDOW\mi-cartera\servidor"
```

```powershell
npm install
```

```powershell
npm start
```

Déjala abierta. Si Windows pregunta, permite el acceso en **redes privadas** para que el celular pueda conectarse.

### Correo para recuperar contraseñas

Al tocar **¿Olvidaste tu contraseña?** la app pide el correo y el servidor envía un **código de 6 números** (vence en 15 minutos, 5 intentos). Con ese código se crea una contraseña nueva.

Para que el correo salga de verdad:

1. Copia `.env.example` como `.env` y llena `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` y `SMTP_FROM`.
2. Con Gmail, `SMTP_PASS` es una *contraseña de aplicación* (se crea en la cuenta de Google con la verificación en dos pasos activada), no tu contraseña normal.
3. Prueba que funcione (llega un correo de ejemplo):

```powershell
npm run probar-correo -- tucorreo@gmail.com
```

Sin configurarlo, **no llega ningún correo**: el código aparece en la ventana del servidor (solo en pruebas).

### Seguridad de las cuentas

- Contraseñas con **scrypt** y una sal por usuario: no se guardan en texto.
- Acceso con **JWT** de 15 minutos y token de refresco de un solo uso, guardado como huella.
- Códigos de recuperación cifrados, vencen en 15 minutos y admiten 5 intentos.
- Límite de intentos para entrar, registrarse y recuperar.
- Cambiar la contraseña cierra las sesiones anteriores.
- Cualquiera que llegue al servidor puede registrarse. La base de préstamos del celular no está cifrada.

## 1. Probarla en el celular con Expo Go

Necesitas Node.js 22.13 o superior en el computador. Abre una segunda ventana de PowerShell (la del servidor sigue encendida).

```powershell
cd "D:\Datos\Documents\TRABAJO DE BRANDOW\mi-cartera"
```

```powershell
npm install
```

```powershell
npx expo start
```

1. Instala **Expo Go** en el celular (Play Store o App Store).
2. Conecta el celular y el computador a la misma red Wi-Fi.
3. Android: escanea el código QR desde Expo Go. iPhone: escanéalo con la cámara.
4. Si no conecta, usa `npx expo start --tunnel`.

Expo Go debe ser compatible con el SDK 58. Si la tienda todavía no ofrece esa versión (suele pasar en iPhone), crea una versión de prueba con EAS (paso 3).

### Límites dentro de Expo Go

- Face ID no funciona en Expo Go (sí en la app instalada).
- `expo-notifications` muestra una advertencia. Los recordatorios locales se prueban mejor en la app instalada.
- La pantalla de carga y el ícono propios solo se ven en la app instalada.

## 2. Comandos de revisión

```powershell
npm run typecheck
```

```powershell
npm test
```

```powershell
npx expo-doctor
```

Pruebas del servidor:

```powershell
npm --prefix servidor test
```

## 3. Publicar con EAS Build

### Antes de la primera compilación

En `app.json` cambia `ios.bundleIdentifier` y `android.package` (hoy `com.micartera.app`) por uno tuyo y único, por ejemplo `com.tuapellido.micartera`. **Después de publicar no se puede cambiar.** El nombre "MiCartera" también puede estar ocupado en las tiendas.

### Publicar primero el servidor

La app instalada **no puede iniciar sesión** si no sabe dónde está el servidor. Hay que publicarlo en un hosting con **HTTPS** y disco permanente (Render, Railway, un VPS…), con estas variables:

- `NODE_ENV=production`
- `JWT_SECRET` (largo y secreto, ver `.env.example`)
- `SMTP_*` para el correo
- `CARPETA_DATOS` apuntando al disco permanente
- `TRUST_PROXY=1` si el hosting usa un proxy

Después agrega la dirección en `eas.json`, dentro de `preview` y `production`:

```json
"env": { "EXPO_PUBLIC_API_URL": "https://tu-servidor.com" }
```

### Preparar

Crea una cuenta en <https://expo.dev> y luego:

```powershell
npx eas-cli@latest login
```

```powershell
npx eas-cli@latest init
```

### Instalar en Android sin tienda (lo más fácil para regalarla)

```powershell
npx eas-cli@latest build --platform android --profile preview
```

Al terminar te da un enlace para descargar el archivo `.apk` e instalarlo.

### Google Play

Requiere cuenta de desarrollador de Google (pago único).

```powershell
npx eas-cli@latest build --platform android --profile production
```

```powershell
npx eas-cli@latest submit --platform android --profile production
```

La primera subida puede tener que hacerse a mano en Play Console.

### App Store

Requiere cuenta de Apple Developer (pago anual). No necesitas un Mac.

```powershell
npx eas-cli@latest build --platform ios --profile production
```

```powershell
npx eas-cli@latest submit --platform ios --profile production
```

### Requisitos de las tiendas

Ambas piden política de privacidad, capturas de pantalla y declarar qué datos maneja la app. Revisa sus políticas sobre **apps de préstamos y servicios financieros** antes de enviarla: explica que es una herramienta privada de registro, que no ofrece ni desembolsa créditos. Aun así pueden rechazarla.

## 4. Cómo hace las cuentas

- **Interés simple mensual:** `monto × % × meses`. Los meses salen de las cuotas: diario 26 por mes (lunes a sábado), cada 5 días 6, semanal 4, quincenal 2, mensual 1. **Los domingos no se cobra:** un cobro que caiga domingo pasa al lunes.
- **Fechas:** la primera cuota es un periodo después de la entrega. Semanal = 7 días (el mismo día de la semana).
- **Redondeo:** las cuotas se redondean a $100 y la diferencia queda en la última.
- **Abonos:** se aplican a las cuotas de la más antigua a la más nueva.
- **Préstamos que ya venían:** en *Nuevo préstamo* se puede escoger *Uno que ya venía*, poner la fecha en que se entregó la plata, el valor de la cuota (opcional) y cuántas cuotas ya pagaron. Esos pagos quedan con la fecha de cada cuota.
- **Renovación:** si se descuenta el saldo, se descuenta completo (incluye intereses que aún no vencían) y el préstamo anterior queda pagado.
- **Ganancia:** la parte de interés de lo que te han pagado, incluido lo descontado en renovaciones.

> **Tasa de usura.** En Colombia cobrar por encima del máximo legal es delito. La app avisa cuando el interés supera el 2 % mensual de referencia (`TASA_REFERENCIA` en `src/utils/prestamos.ts`). La tasa vigente la certifica la Superintendencia Financiera cada mes.

## 5. Excel, avisos, PIN y biometría

- *Ajustes → Exportar a Excel*: hojas de clientes, préstamos, cuotas, pagos y plata prestada.
- *Ajustes → Importar*: clientes desde .xlsx, .csv o una foto. La foto necesita el servidor y funciona mejor con listas impresas.
- **El Excel no restaura préstamos.** Si desinstalas la app o pierdes el celular, los préstamos y pagos se pierden; solo se recuperan los clientes importando el Excel.
- **Avisos de cobros:** a la hora elegida suena solo los días en que vence alguna cuota (y menciona lo atrasado). Un día sin vencimientos no avisa. Se programan 30 días hacia adelante y se renuevan al abrir la app o cambiar los datos.
- **Huella y Face ID:** usan `expo-local-authentication`. El permiso de Face ID está en `app.json`. En Expo Go no funciona Face ID; en la app instalada sí. Siempre se puede entrar con el PIN.
- Cada cuenta que entra en un mismo celular tiene sus propios datos.
- Si olvidas el PIN, se entra otra vez con correo y contraseña.

## 6. Carpetas

```
assets/            ícono, splash, logo.svg y fondo del login
servidor/          cuentas (login) y lectura de fotos
pruebas/           pruebas de las cuentas
src/app/           rutas (Expo Router)
src/screens/       pantallas y asistentes
src/components/    piezas visuales
src/hooks/         estado global y sesión (Zustand)
src/auth/          comunicación con el servidor
src/db/            base de datos SQLite
src/utils/         formato, cálculos, fechas, Excel, respaldo, avisos
src/theme/         theme.ts: colores, letras y espacios
```

Funciones clave: `formatCOP()` y `formatCedula()` en `src/utils/formato.ts`, `calcularCuotas()` en `src/utils/prestamos.ts`.

La versión web (`npm run web`) sirve solo para hacer pruebas.
