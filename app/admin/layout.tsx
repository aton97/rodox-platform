import { requirePlatformRole } from "@/lib/auth/require-platform-role";

export default async function AdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  await requirePlatformRole("admin", "/admin/courses");
  return children;
}
