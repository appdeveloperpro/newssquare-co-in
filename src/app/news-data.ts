export type HeroSlide = {
  id: string;
  category: string;
  title: string;
  description: string;
  href?: string;
  image: string | null;
  imageDescription: string;
};

export const heroSlides: HeroSlide[] = [
  {
    id: "featured-story",
    category: "आज की बड़ी खबर",
    title: "देश-दुनिया की हर ज़रूरी खबर, अब एक नई नज़र के साथ",
    description: "खबरें, उनका संदर्भ और वे सवाल जो सच में मायने रखते हैं।",
    image:
      "https://images.unsplash.com/photo-1519501025264-65ba15a82390?auto=format&fit=crop&w=1600&q=90",
    imageDescription: "शहर की इमारतों का दृश्य",
  },
  {
    id: "hero-uttar-pradesh",
    category: "उत्तर प्रदेश",
    title: "आपके शहर से लेकर प्रदेश तक, हर ज़रूरी खबर",
    description: "स्थानीय आवाज़ों और आपके आसपास की अहम खबरों पर एक नज़र।",
    image:
      "https://images.unsplash.com/photo-1480714378408-67cf0d13bc1b?auto=format&fit=crop&w=1600&q=90",
    imageDescription: "शहर की सड़क और इमारतें",
  },
  {
    id: "hero-politics",
    category: "राजनीति",
    title: "सियासत की हर हलचल, पूरे संदर्भ के साथ",
    description: "नीतियों, फैसलों और जनजीवन पर उनके असर को समझें।",
    image:
      "https://images.unsplash.com/photo-1529107386315-e1a2ed48a620?auto=format&fit=crop&w=1600&q=90",
    imageDescription: "शहर के बीच स्थित एक सरकारी भवन",
  },
  {
    id: "hero-cricket",
    category: "क्रिकेट",
    title: "मैदान से जुड़ी हर बड़ी कहानी और हर अहम अपडेट",
    description: "खेल की दुनिया की हलचल और खिलाड़ियों के सफ़र पर नज़र।",
    image:
      "https://images.unsplash.com/photo-1531415074968-036ba1b575da?auto=format&fit=crop&w=1600&q=90",
    imageDescription: "क्रिकेट का मैदान और बल्ला",
  },
  {
    id: "hero-education",
    category: "शिक्षा",
    title: "शिक्षा और तकनीक से खुलती नई संभावनाएं",
    description: "सीखने, कौशल और बदलती दुनिया से जुड़ी उपयोगी खबरें।",
    image:
      "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=1600&q=90",
    imageDescription: "लैपटॉप पर काम करते लोग",
  },
];
