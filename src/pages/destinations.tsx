import { PageHero } from "@/components/PageHero";
import { FreeConsultationCTA } from "@/components/cta/FreeConsultationCTA";
import { DestinationsSection } from "@/components/destinations/DestinationsSection";

export default function DestinationsPage() {
  return (
    <>
      <PageHero
        eyebrow="Destinations"
        title={
          <>
            Where will your <span className="text-accent">journey</span> take you?
          </>
        }
        subtitle="Compare popular study destinations and explore the university, visa and application support available for each one."
      />
      <DestinationsSection />
      <FreeConsultationCTA />
    </>
  );
}

