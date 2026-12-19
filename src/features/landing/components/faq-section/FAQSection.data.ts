/**
 * The landing page's questions. An item with `linksPartnerProgram` ends its answer with a link to
 * the partner program; the answer itself stays plain text, so the FAQPage structured data repeats
 * it as shown.
 */
export interface LandingFaqItem {
    readonly questionKey: string;
    readonly answerKey: string;
    readonly linksPartnerProgram?: boolean;
}

export const FAQ_DATA: readonly LandingFaqItem[] = [
    {
        questionKey: "landingPage.faq.items.howItWorks.question",
        answerKey: "landingPage.faq.items.howItWorks.answer",
    },
    {
        questionKey: "landingPage.faq.items.directPurchase.question",
        answerKey: "landingPage.faq.items.directPurchase.answer",
    },
    {
        questionKey: "landingPage.faq.items.priceAlerts.question",
        answerKey: "landingPage.faq.items.priceAlerts.answer",
    },
    {
        questionKey: "landingPage.faq.items.language.question",
        answerKey: "landingPage.faq.items.language.answer",
    },
    {
        questionKey: "landingPage.faq.items.updateFrequency.question",
        answerKey: "landingPage.faq.items.updateFrequency.answer",
    },
    {
        questionKey: "landingPage.faq.items.dealers.question",
        answerKey: "landingPage.faq.items.dealers.answer",
    },
    {
        questionKey: "landingPage.faq.items.dealerRequest.question",
        answerKey: "landingPage.faq.items.dealerRequest.answer",
    },
    {
        questionKey: "landingPage.faq.items.partnerListing.question",
        answerKey: "landingPage.faq.items.partnerListing.answer",
        linksPartnerProgram: true,
    },
    {
        questionKey: "landingPage.faq.items.partnerCost.question",
        answerKey: "landingPage.faq.items.partnerCost.answer",
        linksPartnerProgram: true,
    },
    {
        questionKey: "landingPage.faq.items.comparisonBarnebys.question",
        answerKey: "landingPage.faq.items.comparisonBarnebys.answer",
    },
    {
        questionKey: "landingPage.faq.items.comparisonPriceDatabase.question",
        answerKey: "landingPage.faq.items.comparisonPriceDatabase.answer",
    },
];
