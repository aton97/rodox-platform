import { redirect } from "next/navigation";

export default function InstructorCreateCourseRedirect() {
  redirect("/instructor/courses");
}
