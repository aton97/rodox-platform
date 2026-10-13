import { requirePlatformRole } from "@/lib/auth/require-platform-role";

export default async function InstructorLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  await requirePlatformRole("instructor", "/instructor/courses");
  return children;
}
