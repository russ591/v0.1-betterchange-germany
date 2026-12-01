// FAQPage structured data for a list of questions, shared by every page that
// shows an FAQ (course pages through CourseFaq.astro, the in-house workshops
// page directly). Pair it with FaqAccordion.astro, which renders the same
// questions on the page.
export interface FaqItem {
  question: string;
  answer: string;
}

export function faqPageSchema(items: FaqItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((q) => ({
      "@type": "Question",
      name: q.question,
      acceptedAnswer: { "@type": "Answer", text: q.answer },
    })),
  };
}
