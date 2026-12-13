import type { PublicInvitation } from "./schema";

/**
 * Original sample invitation used for the /i/demo preview and tests.
 * All names, places, artwork and copy are fictional and made for Gunita.
 */
export const demoInvitation: PublicInvitation = {
  publicId: "demo",
  eventType: "wedding",
  locale: "en",
  theme: "asul",
  hostNames: "Miguel & Isabela",
  welcomeMessage: "Two paths, finally one — and we would love for you to be there.",
  timezone: "Asia/Manila",
  eventDate: "2027-03-13",
  startTime: "15:00",
  endTime: "21:00",
  venueName: "Hardin ng Liwanag, Tagaytay",
  venueAddress: "Hardin ng Liwanag, Purok 4, Tagaytay City, Cavite",
  // Fictional venue; the demo pin sits in central Tagaytay for illustration.
  venueLocation: { lat: 14.115, lng: 120.962, zoom: 14 },
  mapUrl: "https://www.google.com/maps/search/?api=1&query=Tagaytay+City",
  coverPhotoId: "dusk",
  slideshow: true,
  photos: [
    { id: "dusk", url: "/demo/dusk.svg", alt: "Hills at dusk under a blue and pink sky", focalX: 50, focalY: 60 },
    { id: "capiz", url: "/demo/capiz.svg", alt: "A capiz shell window glowing with soft light", focalX: 50, focalY: 50 },
    { id: "bamboo", url: "/demo/bamboo.svg", alt: "Bamboo grove in a garden", focalX: 50, focalY: 50 },
    { id: "sampaguita", url: "/demo/sampaguita.svg", alt: "Sampaguita flowers", focalX: 50, focalY: 50 },
    { id: "map", url: "/demo/map.svg", alt: "Illustrated map to Hardin ng Liwanag", focalX: 50, focalY: 50 },
  ],
  rsvp: {
    enabled: true,
    deadline: "2027-02-20",
    partySizeLimit: 2,
    askContact: true,
    askMessage: true,
  },
  sections: [
    { id: "s-welcome", type: "welcome", title: "Welcome", isVisible: true, heroPhotoId: "dusk", content: {} },
    {
      id: "s-schedule",
      type: "schedule",
      title: "Schedule",
      isVisible: true,
      heroPhotoId: "bamboo",
      content: {
        items: [
          {
            id: "sch-1",
            icon: "💍",
            label: "Wedding Ceremony",
            date: "2027-03-13",
            startTime: "15:00",
            endTime: "16:30",
            description:
              "Join us as we say our vows beneath the garden trees.\nPlease arrive 30 minutes before the ceremony begins.",
            venueName: "The Garden Lawn",
            address: "Hardin ng Liwanag, Tagaytay City",
            directionsUrl: "https://www.google.com/maps/search/?api=1&query=Tagaytay+City",
          },
          {
            id: "sch-2",
            icon: "🥂",
            label: "Dinner and Dancing",
            date: "2027-03-13",
            startTime: "17:30",
            endTime: "21:00",
            description: "Dinner, stories, and dancing into the night.",
            venueName: "Bulwagang Kapis",
            address: "Hardin ng Liwanag, Tagaytay City",
            directionsUrl: "https://www.google.com/maps/search/?api=1&query=Tagaytay+City",
            lodgingUrl: "https://www.google.com/maps/search/?api=1&query=hotels+Tagaytay+City",
          },
        ],
      },
    },
    {
      id: "s-entourage",
      type: "entourage",
      title: "Entourage",
      isVisible: true,
      heroPhotoId: "capiz",
      content: {
        groups: [
          { id: "g1", title: "Parents of the Groom", layout: "list", width: "half", rows: [{ id: "r1", left: "Ramon D. Salazar" }, { id: "r2", left: "Teresa M. Salazar" }] },
          { id: "g2", title: "Parents of the Bride", layout: "list", width: "half", rows: [{ id: "r3", left: "Antonio B. Villanueva" }, { id: "r4", left: "Corazon L. Villanueva" }] },
          {
            id: "g3",
            title: "Principal Sponsors",
            layout: "pairs",
            width: "full",
            rows: [
              { id: "r5", left: "Ernesto P. Ramos", right: "Lourdes A. Ramos" },
              { id: "r6", left: "Danilo C. Mercado", right: "Rosario T. Mercado" },
              { id: "r7", left: "Felipe G. Cruz", right: "Amelia S. Cruz" },
              { id: "r8", left: "Rogelio V. Santos", right: "Milagros D. Santos" },
            ],
          },
          { id: "g4", title: "Best Man", layout: "list", width: "half", rows: [{ id: "r9", left: "Carlo Salazar" }] },
          { id: "g5", title: "Maid of Honor", layout: "list", width: "half", rows: [{ id: "r10", left: "Patricia Villanueva" }] },
          {
            id: "g6",
            title: "Secondary Sponsors",
            layout: "pairs",
            width: "full",
            rows: [
              { id: "r11", left: "Jose Mendoza", label: "Candle", right: "Andrea Mendoza" },
              { id: "r12", left: "Paolo Reyes", label: "Veil", right: "Camille Reyes" },
              { id: "r13", left: "Marco Lim", label: "Cord", right: "Bianca Lim" },
            ],
          },
          { id: "g7", title: "Groomsmen", layout: "list", width: "half", rows: [{ id: "r14", left: "Nico Aquino" }, { id: "r15", left: "Gabriel Torres" }, { id: "r16", left: "Rafael Dizon" }] },
          { id: "g8", title: "Bridesmaids", layout: "list", width: "half", rows: [{ id: "r17", left: "Sofia Navarro" }, { id: "r18", left: "Clarisse Bautista" }, { id: "r19", left: "Janine Ocampo" }] },
          { id: "g9", title: "Ring Bearer", layout: "list", width: "half", rows: [{ id: "r20", left: "Lucas Mendoza" }] },
          { id: "g10", title: "Flower Girl", layout: "list", width: "half", rows: [{ id: "r21", left: "Ella Reyes" }] },
        ],
      },
    },
    {
      id: "s-attire",
      type: "attire",
      title: "Attire",
      isVisible: true,
      heroPhotoId: "sampaguita",
      content: {
        intro: "We would love to see you in these colors on our special day.",
        groups: [
          {
            id: "a1",
            label: "Principal Sponsors",
            dressCode: "Formal — barong or suit; long gown",
            colors: [
              { name: "Slate Blue", hex: "#5b6f8a" },
              { name: "Navy", hex: "#2f3e56" },
              { name: "Silver Gray", hex: "#a7adb5" },
            ],
          },
          {
            id: "a2",
            label: "Guests",
            dressCode: "Semi-formal",
            colors: [
              { name: "Powder Blue", hex: "#cddff0" },
              { name: "Cream", hex: "#f3e8cf" },
              { name: "Blush", hex: "#efd3d2" },
              { name: "Sage", hex: "#b9c8b1" },
              { name: "Teal", hex: "#5d9aa3" },
            ],
          },
        ],
      },
    },
    {
      id: "s-faq",
      type: "faq",
      title: "Before You Go",
      isVisible: true,
      heroPhotoId: "capiz",
      content: {
        items: [
          { id: "f1", icon: "🗓️", answer: "Kindly confirm your attendance by *February 20, 2027*." },
          { id: "f2", icon: "🪑", answer: "Seating is limited, so an early reply helps us a lot." },
          { id: "f3", icon: "🚗", question: "Is there parking?", answer: "Yes, free parking is available inside the venue." },
          { id: "f4", icon: "🌦️", answer: "Tagaytay gets cool at night — bring a shawl or a light jacket." },
          { id: "f5", icon: "📞", question: "Questions?", answer: "Contact Patricia (Maid of Honor) at 0917 000 0000." },
        ],
      },
    },
    {
      id: "s-map",
      type: "map",
      title: "Location",
      isVisible: true,
      heroPhotoId: "bamboo",
      content: {
        note: "About 15 minutes from the Tagaytay Rotonda. Follow the “Hardin ng Liwanag” signs.",
        mapPhotoId: "map",
        showMap: true,
        directionsUrl: "https://www.google.com/maps/search/?api=1&query=Tagaytay+City",
      },
    },
    {
      id: "s-gift",
      type: "gift",
      title: "Gifts",
      isVisible: true,
      heroPhotoId: "sampaguita",
      content: {
        message:
          "Your presence is the greatest gift. *Your prayers and love are all we ask.* If you wish to give nonetheless, we would gratefully welcome a gift toward our new home.",
      },
    },
    {
      id: "s-closing",
      type: "closing",
      title: "Thank You",
      isVisible: true,
      heroPhotoId: "dusk",
      content: {
        signoff: "With love,",
        names: "Isabela Villanueva & Miguel Salazar",
        message: "Thank you for being part of our story.",
        ornament: true,
      },
    },
  ],
};
