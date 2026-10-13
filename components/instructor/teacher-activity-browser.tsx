"use client";

import { ClipboardCheck, Search, X } from "lucide-react";
import { createContext, ReactNode, useContext, useDeferredValue, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";

type ActivityNode = {
  id: string;
  searchText: string;
  node: ReactNode;
};

export type ActivityUnitNode = {
  id: string;
  number: string;
  label: string;
  title: string;
  activities: ActivityNode[];
  unassigned?: boolean;
};

type ActivitySelection = {
  selectedId: string | null;
  select: (id: string) => void;
  close: () => void;
};

const ActivitySelectionContext = createContext<ActivitySelection | null>(null);

function useActivitySelection() {
  const value = useContext(ActivitySelectionContext);
  if (!value) throw new Error("Activity components must be rendered inside TeacherActivityBrowser.");
  return value;
}

function UnitAccordion({ unit, initiallyOpen }: { unit: ActivityUnitNode; initiallyOpen: boolean }) {
  const [open, setOpen] = useState(initiallyOpen);

  return <section className={`teacher-activity-unit${unit.unassigned ? " teacher-activity-unit--unassigned" : ""}`}>
    <button className="teacher-activity-unit__toggle" type="button" aria-expanded={open} onClick={() => setOpen((current) => !current)}>
      <span>{unit.number}</span>
      <div><small>{unit.label}</small><strong>{unit.title}</strong></div>
      <em>{unit.activities.length} {unit.activities.length === 1 ? "actividad" : "actividades"}</em>
      <span className="teacher-material-chevron" aria-hidden="true">⌄</span>
    </button>
    {open ? <div className="teacher-activity-unit__body">{unit.activities.length ? unit.activities.map((activity) => activity.node) : <p className="teacher-activity-unit__empty">No hay actividades en esta unidad.</p>}</div> : null}
  </section>;
}

export function TeacherActivityBrowser({ units }: { units: ActivityUnitNode[] }) {
  const [query, setQuery] = useState("");
  const [unitId, setUnitId] = useState("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const deferredQuery = useDeferredValue(query.trim().toLocaleLowerCase("es"));
  const selection = useMemo<ActivitySelection>(() => ({ selectedId, select: setSelectedId, close: () => setSelectedId(null) }), [selectedId]);
  const visibleUnits = units.flatMap((unit) => {
    if (unitId !== "all" && unit.id !== unitId) return [];
    const activities = deferredQuery ? unit.activities.filter((activity) => activity.searchText.includes(deferredQuery)) : unit.activities;
    if (deferredQuery && activities.length === 0) return [];
    return [{ ...unit, activities }];
  });

  return <ActivitySelectionContext.Provider value={selection}>
    <div className="teacher-activity-filters-v2">
      <label><Search aria-hidden="true"/><span className="sr-only">Buscar actividades</span><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar actividades..."/></label>
      <label><span className="sr-only">Filtrar por unidad</span><select value={unitId} onChange={(event) => setUnitId(event.target.value)}><option value="all">Todas las unidades</option>{units.map((unit) => <option key={unit.id} value={unit.id}>{unit.label} · {unit.title}</option>)}</select></label>
    </div>
    {visibleUnits.length ? <div className="teacher-activity-units">{visibleUnits.map((unit, index) => <UnitAccordion key={unit.id} unit={unit} initiallyOpen={index === 0}/>)}</div> : <p className="teacher-activity-search-empty">No encontramos actividades con los filtros seleccionados.</p>}
  </ActivitySelectionContext.Provider>;
}

export function TeacherActivityCardFrame({ activityId, children }: { activityId: string; children: ReactNode }) {
  const { selectedId } = useActivitySelection();
  return <article className={`teacher-activity-card teacher-activity-card--compact${selectedId === activityId ? " is-selected" : ""}`} id={`activity-${activityId}`}>{children}</article>;
}

export function ActivityDetailButton({ activityId }: { activityId: string }) {
  const { select } = useActivitySelection();
  return <button className="teacher-activity-detail-button" type="button" onClick={() => select(activityId)}>Ver detalle</button>;
}

export function TeacherActivityDrawer({ activityId, title, status, statusClass, deliveredCount, details, deliveries, actions }: { activityId: string; title: string; status: string; statusClass: string; deliveredCount: number; details: ReactNode; deliveries: ReactNode; actions: ReactNode }) {
  const { selectedId, close } = useActivitySelection();
  const [tab, setTab] = useState<"details" | "deliveries">("details");
  const active = selectedId === activityId;

  useEffect(() => {
    if (!active) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") close();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [active, close]);

  if (!active) return null;
  return createPortal(<div className="teacher-activity-drawer-layer">
    <button className="teacher-activity-drawer-scrim" type="button" aria-label="Cerrar detalle" onClick={close}/>
    <aside className="teacher-activity-drawer" role="dialog" aria-modal="false" aria-label={`Detalle de ${title}`}>
      <header><span><ClipboardCheck/></span><div><h3>{title}</h3><b className={`teacher-activity-status ${statusClass}`}>{status}</b></div><button type="button" onClick={close} aria-label="Cerrar detalle"><X/></button></header>
      <nav aria-label="Secciones del detalle">
        <button type="button" className={tab === "details" ? "active" : undefined} aria-current={tab === "details" ? "page" : undefined} onClick={() => setTab("details")}>Detalles</button>
        <button type="button" className={tab === "deliveries" ? "active" : undefined} aria-current={tab === "deliveries" ? "page" : undefined} onClick={() => setTab("deliveries")}>Entregas ({deliveredCount})</button>
        <button type="button" disabled aria-disabled="true" title="Comentarios no disponibles">Comentarios (0)</button>
      </nav>
      <div className="teacher-activity-drawer__content">{tab === "details" ? details : deliveries}</div>
      <footer>{actions}</footer>
    </aside>
  </div>, document.body);
}
