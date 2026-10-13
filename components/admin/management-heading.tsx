import type { ReactNode } from "react";

type AdminManagementHeadingProps = {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
};

export function AdminManagementHeading({ icon, title, description, action }: AdminManagementHeadingProps) {
  return <header className="admin-management-heading">
    <span className="admin-management-heading__icon">{icon}</span>
    <div><h1>{title}</h1><p>{description}</p></div>
    {action ? <div className="admin-management-heading__action">{action}</div> : null}
  </header>;
}
