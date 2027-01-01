# RODOx

RODOx es una comunidad de aprendizaje tecnológico donde estudiantes avanzados, egresados y jóvenes profesionales convierten experiencia real en aprendizaje práctico y cercano.

> Estado actual: **Fase 8A — Plataforma local con cohortes y base segura de facturación.** El proyecto todavía no está desplegado ni procesa pagos reales.

## Stack

- Next.js (App Router), React y TypeScript estricto
- Tailwind CSS
- Supabase local y PostgreSQL
- Zod para validación
- Lucide React para iconografía

## Requisitos

- Node.js 22.18 o superior
- npm
- Docker Desktop con el motor iniciado
- Supabase CLI (instalado como dependencia de desarrollo)

## Instalación y frontend

```bash
npm install
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000).

Rutas disponibles:

- `/`: landing principal y formulario de interesados
- `/courses`: catálogo con búsqueda y filtros por categoría y nivel
- `/courses/[slug]`: programa preliminar y propuesta de cada experiencia
- `/auth`: registro e inicio de sesión con Supabase Auth local
- `/learn`: dashboard protegido, inscripción y continuación de cursos
- `/learn/[courseSlug]/[lessonId]`: reproductor de lecciones, navegación y progreso
- `/learn/calendar`: agenda de cohortes del estudiante
- `/instructor`: dashboard del instructor y creación de cursos
- `/instructor/courses/[courseId]`: editor de módulos, lecciones y publicación
- `/admin`: métricas, usuarios y moderación editorial

## Supabase local

```bash
npx supabase start
npx supabase status
```

Para detener el stack:

```bash
npx supabase stop
```

Para recrear la base desde las migraciones (operación destructiva sobre datos locales):

```bash
npx supabase db reset
```

Después de `supabase start`, copia la URL local y la publishable key mostradas por el CLI a `.env.local`:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:55321
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=tu_publishable_key_local
```

Nunca uses una `service_role` o secret key en variables `NEXT_PUBLIC_*`.

RODOx usa el rango local `55320–55329` para no colisionar con otras instancias de Supabase. La API está en `http://127.0.0.1:55321`, PostgreSQL en `55322` y Studio en `http://127.0.0.1:55323`.

## Primer administrador

Ninguna cuenta puede asignarse este rol desde la aplicación. Crea el usuario en Supabase (Authentication) y ejecuta una sola vez en el SQL Editor:

```sql
update public.profiles set platform_role = 'admin'
where id = (select id from auth.users where email = 'correo-del-administrador');
```

Después, los roles se cambian desde `/admin/users`.

## Scripts

- `npm run dev`: servidor de desarrollo
- `npm run build`: build de producción local
- `npm run lint`: ESLint
- `npm run typecheck`: verificación TypeScript
- `npm test`: pruebas de horarios, roles y certificados (no necesita Docker)
- `npm run supabase:start`: inicia Supabase local
- `npm run supabase:status`: muestra URLs y estado local
- `npm run supabase:stop`: detiene Supabase local

## Estructura

```text
app/                 Rutas, metadata y estilos globales
components/layout/   Header y footer
components/landing/  Secciones de la landing
components/forms/    Formulario de interesados
components/ui/       Elementos de interfaz reutilizables
lib/supabase/        Cliente centralizado de Supabase
lib/validations/     Esquemas Zod
supabase/migrations/ Esquema PostgreSQL versionado
types/               Tipos compartidos futuros
```

La tabla `interest_leads` usa RLS: visitantes anónimos solo pueden insertar. No pueden consultar, actualizar ni eliminar registros.

## Roadmap

1. Fase 1 — Landing y waitlist ✓
2. Fase 2 — Catálogo ✓
3. Fase 3 — Detalle de curso ✓
4. Fase 4 — Base del aula virtual ✓
5. Fase 5 — Dashboard estudiante y progreso ✓
6. Fase 6 — Dashboard y editor del instructor ✓
7. Fase 7 — Administración y moderación ✓
8. Fase 8A — Cohortes y modelo de facturación ✓
9. Fase 8B — Edición y orden del programa ✓
10. Fase 8C — Storage privado y contenido multimedia ✓
11. Fase 8D — Matrículas, vacantes y calendario ✓
12. Fase 8E — Stripe Checkout y webhook seguro ✓
13. Fase 8F — Observabilidad y producción

El despliegue futuro previsto es Vercel + Supabase Cloud. No se ha conectado ni desplegado ningún servicio remoto, y los cobros reales permanecen desactivados hasta configurar Stripe y verificar webhooks.
