# Gin & Novels

Prototipo local de una plataforma educativa de arte, construido con React, TypeScript y Vite.

## Ejecutar en local

```bash
npm install
npm run dev
```

Vite mostrará la URL local en la terminal.

## Compilar para producción

```bash
npm run build
```

La salida lista para Vercel se genera en `dist/`.

## Configuración de Supabase Auth

Copia `.env.example` como `.env.local` y agrega la URL y la clave publicable del proyecto:

```bash
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_your_key
```

Configura las mismas variables en Vercel para Production, Preview y Development. Nunca uses la clave `service_role` en una variable `VITE_*` ni en el navegador.

En **Authentication → URL Configuration** de Supabase usa como URL principal el dominio canónico y permite las siguientes redirecciones durante la transición:

```text
http://localhost:5175/**
https://ginn-novels.vercel.app/**
https://ginnnovels.com/**
https://www.ginnnovels.com/**
https://ginandnovels.com/**
https://www.ginandnovels.com/**
```

La migración inicial de perfiles está en `supabase/migrations/202612090001_create_profiles.sql`. Crea un perfil por cada usuario de Auth y aplica RLS para que cada persona solo pueda consultar o editar su propio registro.

La segunda migración crea roles protegidos en `user_roles`. Las cuentas `georginany8@gmail.com` e `isaias.nino.rincon@gmail.com` reciben el rol `admin`. Las cuentas de alumnos usan el rol interno `member`.

La tercera migración agrega la función protegida `delete_user_account()`. Solo una persona autenticada puede ejecutarla y únicamente elimina su propia cuenta; los registros de `profiles` y `user_roles` se eliminan automáticamente por sus llaves foráneas con cascada.

La migración `202612120001_admin_panel.sql` crea el catálogo administrable, las lecciones y los accesos por curso. El panel está disponible en `#/admin` únicamente para las cuentas con rol `admin`. Tanto `georginany8@gmail.com` como `isaias.nino.rincon@gmail.com` reciben ese rol, incluyendo cuentas que ya existían antes de aplicar la migración.

Aplica `202612270001_add_teacher_role.sql` y luego `202612270002_teacher_course_access.sql` como migraciones separadas. Después, en **Panel admin → Profesores**, elige una cuenta registrada y los cursos a su cargo. El panel docente consulta las inscripciones de esos cursos. **Mis cursos** reúne los accesos de la cuenta actual.

Las contraseñas no se guardan en `profiles` ni se exponen al navegador. Supabase Auth las almacena como hashes y se encarga del registro, inicio de sesión, recuperación y actualización segura.

Para habilitar Google, activa el proveedor en **Authentication → Providers → Google** y configura el Client ID y Client Secret de Google Cloud. En Google Cloud, registra como URI de redirección autorizada la URL de callback que muestra Supabase, con el formato:

```text
https://<project-ref>.supabase.co/auth/v1/callback
```

## Funcionalidad actual

- Página de inicio con intención, misión y visión.
- Catálogo de cursos.
- Curso demostrativo de acuarela botánica con 10 lecciones.
- Página interactiva para la lección 6 con video de YouTube, comentarios locales y portafolio de evidencias.
- Registro e inicio de sesión reales con Supabase Auth.
- Confirmación de correo, sesión persistente, cierre de sesión y recuperación de contraseña por correo.
- Registro e inicio de sesión real con Google OAuth.
- Perfil de usuario para editar el nombre, crear o cambiar la contraseña y eliminar definitivamente la cuenta.
- Cursos bloqueados por defecto y compras simuladas persistidas en `localStorage`.
- Protección local de las rutas del curso y sus lecciones.
- Progreso de lecciones guardado en `localStorage`.
- Imágenes del portafolio guardadas localmente en IndexedDB.
- Diseño adaptable para escritorio y móvil.
- Panel administrativo protegido para editar nombres, descripciones, precios, ofertas programadas, estado y nivel de los cursos.
- Edición de títulos, duración, video, descripción e introducción de las lecciones de Acuarela botánica.
- Consulta de cuentas registradas y asignación o retiro manual de acceso a cursos.
- Invitaciones de acceso por correo antes del registro; el curso se activa automáticamente cuando la persona crea su cuenta con ese mismo correo.
- Catálogo y accesos almacenados en Supabase con políticas RLS que validan el rol administrativo en el servidor.

## Próxima migración de datos

Las compras, el progreso, los comentarios y las evidencias todavía se guardan localmente. La siguiente etapa será crear tablas y políticas RLS por usuario para mover esos datos a Supabase.
