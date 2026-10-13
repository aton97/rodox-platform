"use client";

import { useState } from "react";
import { setPlatformRole } from "@/app/admin/actions";

export function RoleUpdateForm({ profileId, currentRole, personName }: { profileId: string; currentRole: string; personName: string }) {
  const [role, setRole] = useState(currentRole);
  return <form action={setPlatformRole} className="admin-role-form" onSubmit={(event) => {
    if (role === currentRole) { event.preventDefault(); return; }
    if (!window.confirm(`¿Confirmas cambiar el perfil de ${personName} a ${role === "admin" ? "Administrador" : role === "instructor" ? "Docente" : "Estudiante"}?`)) event.preventDefault();
  }}>
    <input type="hidden" name="profileId" value={profileId}/>
    <select name="role" value={role} onChange={(event) => setRole(event.target.value)} aria-label={`Perfil de ${personName}`}>
      <option value="member">Estudiante</option><option value="instructor">Docente</option><option value="admin">Administrador</option>
    </select>
    <button type="submit" disabled={role === currentRole}>Guardar</button>
  </form>;
}
