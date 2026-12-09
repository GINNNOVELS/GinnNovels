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

## Funcionalidad actual

- Página de inicio con intención, misión y visión.
- Catálogo de cursos.
- Curso demostrativo de acuarela botánica con 10 lecciones.
- Página interactiva para la lección 6 con video de YouTube, comentarios locales y portafolio de evidencias.
- Registro e inicio de sesión simulados en el navegador.
- Cursos bloqueados por defecto y compras simuladas persistidas en `localStorage`.
- Protección local de las rutas del curso y sus lecciones.
- Progreso de lecciones guardado en `localStorage`.
- Imágenes del portafolio guardadas localmente en IndexedDB.
- Diseño adaptable para escritorio y móvil.

## Conectar Supabase después

La autenticación y el progreso están aislados en el estado principal de `src/App.tsx`. Para pasar a datos reales, sustituye las lecturas y escrituras de `localStorage` por Supabase Auth y una tabla de progreso por usuario.
