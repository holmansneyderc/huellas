# Huella en Casa

Aplicación de coordinación de visitas veterinarias a domicilio en Bogotá. Coordinación registra la solicitud, busca casos por mascota o cédula, reserva un cupo compatible y registra la confirmación después de contactar al tutor. Cada profesional ve sus propias asignaciones y puede aceptarlas o rechazarlas. El rechazo libera el cupo y devuelve la solicitud a la bandeja.

## Desarrollo local

Usa Node.js 22.12 o superior y ejecuta `npm ci` y `npm run dev`. Vite muestra la dirección de acceso. La aplicación requiere Supabase al iniciar. La agenda y el directorio muestran únicamente filas devueltas por el proyecto configurado. Para trabajar con datos reales configura ambas variables de [.env.example](.env.example) en `.env.local` y reinicia Vite. Usa únicamente la clave pública del proyecto en el cliente.

## Base de datos y acceso

1. Aplica en orden las migraciones de [supabase/migrations](supabase/migrations) al proyecto elegido. En una instancia local de Supabase, `supabase start` prepara los servicios y aplica las migraciones pendientes. Para un proyecto remoto previamente vinculado, revisa primero `supabase db push --remote --dry-run --skip-vault` y aplica con `supabase db push --remote --skip-vault`.
2. Para el primer acceso administrativo, crea una cuenta de coordinación en Supabase Authentication y un registro en `public.profiles` con su UUID, el nombre visible, rol `coordinator` y `active = true`. La aplicación permite gestionar el resto del equipo desde **Veterinarios y cupos**.
3. Abre **Veterinarios y cupos → Veterinarios**. Escribe el nombre, revisa los servicios y pulsa **Registrar veterinario**. El profesional aparece activo en Supabase y queda disponible para asignaciones inmediatamente. El correo de contacto, sector y equipos son opcionales. Para ecografía se necesita un ecógrafo activo asignado.
4. Cada alta crea cuatro cupos en la próxima fecha de Bogotá: 08:00–10:00, 10:00–12:00, 14:00–16:00 y 16:00–18:00. Usa **Ver horarios** en el directorio para encontrar los de ese profesional. En **Cupos** puedes crear, editar y cancelar los que sigan libres. Las reservas protegen el horario de la visita.
5. Selecciona **Crear solicitud** tras registrar el veterinario o abre **Nueva solicitud** desde la agenda. Al elegir servicio y sector puedes usar una de las franjas disponibles o indicar la fecha solicitada por el tutor.
6. Desde **Nueva solicitud**, registra tutor, mascota, servicio, dirección, sector y franja. Reserva el cupo. El profesional con cuenta responde desde su sesión. Cuando el veterinario carece de cuenta, coordinación puede registrar la respuesta que le comunicó. Coordinación registra la confirmación al tutor después del contacto. La agenda se actualiza al volver a la ventana, cada 30 segundos o pulsando **Actualizar agenda**. Puedes consultar una cita por folio, nombre de mascota, nombre de tutor o cédula y ver el folio, la fecha y su estado.

La aplicación elimina al abrirse la antigua copia de visitas de localStorage. Los datos operativos se consultan con los permisos del usuario y la sesión dura en esa pestaña hasta el cierre de sesión o su caducidad.

## Comprobación y distribución

Ejecuta `npm run lint`, `npm test` y `npm run build`. Las pruebas usan datos sintéticos y PostgreSQL local en memoria. Las pruebas de interfaz requieren Chrome. Si está en una ruta no estándar, configura `CHROME_PATH`. La compilación genera `dist/` para servir en un alojamiento estático HTTPS. Define las variables públicas de Supabase antes de compilar la versión conectada.

### Recorrido completo con Supabase

`npm run test:e2e` abre Chrome y ejecuta las operaciones desde la cuenta de coordinación contra una instancia aislada de Supabase con las migraciones del repositorio aplicadas. La única cuenta que debe existir al comenzar es la de coordinación. Prepara las variables siguientes en el entorno de pruebas:

| Variable | Contenido |
| --- | --- |
| `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` | URL local y clave pública de Supabase |
| `HUELLAS_QA_COORDINATOR` y `HUELLAS_QA_PASSWORD` | Cuenta sintética de coordinación |
| `HUELLAS_QA_APP_URL` | URL local de la interfaz conectada a esa instancia |

También puedes ejecutar `node --env-file=/ruta/privada/qa.env --test tests/native.mjs`. Cada ejecución usa nombres nuevos y conserva los registros sintéticos para que puedas consultarlos después en la agenda y el directorio. El recorrido abarca catálogo, equipo, alta directa del veterinario, cuatro cupos iniciales, edición y cancelación de horarios, disponibilidad, alta de solicitud, rechazo, reasignación, aceptación y confirmación. Contrasta los resultados visibles con consultas a PostgreSQL a través de PostgREST.

### Endpoints que utiliza la interfaz

| Operación | Endpoint |
| --- | --- |
| Cuenta profesional e inicio de sesión | `POST /auth/v1/signup`, `POST /auth/v1/token?grant_type=password` |
| Activar una invitación verificada | `POST /rest/v1/rpc/huellas_claim_invitation` |
| Consultar directorio, equipo y cupos | `POST /rest/v1/rpc/huellas_management` |
| Registrar o actualizar recursos y disponibilidad | `POST /rest/v1/rpc/huellas_manage` |
| Consultar franjas compatibles por servicio y sector | `POST /rest/v1/rpc/huellas_available_windows` |
| Consultar sectores y servicios activos | `POST /rest/v1/rpc/huellas_intake_catalog` |
| Registrar solicitud y obtener su folio | `POST /rest/v1/rpc/create_service_request` |
| Consultar visitas según el perfil | `GET /rest/v1/huellas_agenda` |
| Consultar y reservar un cupo compatible | `POST /rest/v1/rpc/huellas_slot_options`, `POST /rest/v1/rpc/huellas_reserve_slot` |
| Aceptar o rechazar y registrar confirmación al tutor | `POST /rest/v1/rpc/respond_to_assignment`, `POST /rest/v1/rpc/confirm_service_request` |

Desde **Agenda → Ver caso → Llamadas al tutor**, coordinación registra el resultado del contacto. Las llamadas se consultan en `public.tutor_calls`, vinculadas a la visita mediante `request_id`.
