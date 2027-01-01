import { CoursePreview } from "@/components/landing/course-preview";
import { Faq } from "@/components/landing/faq";
import { Hero } from "@/components/landing/hero";
import { HowItWorks } from "@/components/landing/how-it-works";
import { InterestSection } from "@/components/landing/interest-section";
import styles from "@/components/landing/public.module.css";
import { Students } from "@/components/landing/students";
import { Teachers } from "@/components/landing/teachers";
import { Footer } from "@/components/layout/footer";
import { Header } from "@/components/layout/header";
import { getPublicCourses } from "@/lib/catalog/public-courses";

export default async function Home() {
  const courses = (await getPublicCourses()) ?? [];
  return <>
    <Header />
    <main className={styles.page}>
      <Hero courses={courses} />
      <CoursePreview courses={courses} />
      <HowItWorks />
      <Teachers courses={courses} />
      <Students />
      <Faq />
      <InterestSection />
    </main>
    <Footer />
  </>;
}
