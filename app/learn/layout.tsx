import { requirePlatformRole } from "@/lib/auth/require-platform-role";

export default async function LearnLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  await requirePlatformRole("member", "/learn/courses");
  return children;
}
