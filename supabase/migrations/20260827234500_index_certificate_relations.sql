create index if not exists certificates_cohort_id_idx
  on public.certificates(cohort_id);

create index if not exists certificates_template_id_idx
  on public.certificates(template_id);
