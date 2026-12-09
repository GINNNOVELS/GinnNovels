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

La segunda migración crea roles protegidos en `user_roles`. Las cuentas `georginany8@gmail.com` e `isaias.nino.rincon@gmail.com` reciben el rol `admin`; ninguna otra cuenta puede asignarse o modificar roles desde el navegador.

## Funcionalidad actual

- Página de inicio con intención, misión y visión.
- Catálogo de cursos.
- Curso demostrativo de acuarela botánica con 10 lecciones.
- Página interactiva para la lección 6 con video de YouTube, comentarios locales y portafolio de evidencias.
- Registro e inicio de sesión reales con Supabase Auth.
- Confirmación de correo, sesión persistente y cierre de sesión.
- Flujos OAuth preparados para Google y Apple; cada proveedor debe habilitarse en Supabase.
- Cursos bloqueados por defecto y compras simuladas persistidas en `localStorage`.
- Protección local de las rutas del curso y sus lecciones.
- Progreso de lecciones guardado en `localStorage`.
- Imágenes del portafolio guardadas localmente en IndexedDB.
- Diseño adaptable para escritorio y móvil.

## Próxima migración de datos

Las compras, el progreso, los comentarios y las evidencias todavía se guardan localmente. La siguiente etapa será crear tablas y políticas RLS por usuario para mover esos datos a Supabase.
