-- RODOx presents introductory courses as "Básico" throughout the product.
-- Normalize existing records before replacing the original constraint.
alter table public.courses drop constraint if exists courses_level_check;

update public.courses
set level = 'Básico'
where level = 'Inicial';

alter table public.courses
add constraint courses_level_check
check (level in ('Básico', 'Intermedio', 'Avanzado'));
