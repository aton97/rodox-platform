type Props = { eyebrow: string; title: string; description?: string; centered?: boolean };

export function SectionTitle({ eyebrow, title, description, centered = false }: Props) {
  return (
    <div className={`section-title${centered ? " section-title--center" : ""}`}>
      <span className="eyebrow">{eyebrow}</span>
      <h2>{title}</h2>
      {description && <p>{description}</p>}
    </div>
  );
}
