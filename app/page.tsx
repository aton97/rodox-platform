import { AboutRodox } from "@/components/landing/about-rodox";
import { CoursePreview } from "@/components/landing/course-preview";
import { Faq } from "@/components/landing/faq";
import { Hero } from "@/components/landing/hero";
import { InterestSection } from "@/components/landing/interest-section";
import { WhyRodox } from "@/components/landing/why-rodox";
import { Footer } from "@/components/layout/footer";
import { Header } from "@/components/layout/header";

export default function Home() {
  return (
    <>
      <Header />
      <main>
        <Hero />
        <CoursePreview />
        <AboutRodox />
        <WhyRodox />
        <Faq />
        <InterestSection />
      </main>
      <Footer />
    </>
  );
}
