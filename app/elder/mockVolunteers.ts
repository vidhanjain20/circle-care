// Fictional "Demo profile" volunteers, keyed by person id. No addresses.
export type VolunteerProfile = {
  relationship: string;
  approxDistance: string;
  tasksHappyToDo: string[];
  availability: string;
  certificates: { name: string; selfReported: true }[];
};

export const MOCK_VOLUNTEERS: Record<string, VolunteerProfile> = {
  priya: {
    relationship: "Your daughter",
    approxDistance: "In Manchester",
    tasksHappyToDo: ["Phone calls", "Sorting paperwork", "Online shopping"],
    availability: "Most evenings and weekends",
    certificates: [],
  },
  nikki: {
    relationship: "Your neighbour",
    approxDistance: "Next door, about 2 minutes' walk",
    tasksHappyToDo: ["Shopping", "Reaching things down", "A cup of tea and a chat"],
    availability: "Weekday mornings and afternoons",
    certificates: [],
  },
  sam: {
    relationship: "Friend from the football club",
    approxDistance: "About 3 km away",
    tasksHappyToDo: ["Shopping", "Lifts to appointments", "Sitting and chatting"],
    availability: "Weekday evenings",
    certificates: [],
  },
  ade: {
    relationship: "Community volunteer",
    approxDistance: "About 1 km away",
    tasksHappyToDo: ["Shopping", "Visiting", "Phone calls"],
    availability: "Weekends",
    certificates: [],
  },
  jo: {
    relationship: "Community nurse",
    approxDistance: "About 1.5 km away",
    tasksHappyToDo: ["Visiting", "Being there while you use your own devices"],
    availability: "Tuesday and Thursday daytimes",
    certificates: [{ name: "Nursing qualification", selfReported: true }],
  },
  lee: {
    relationship: "Community volunteer",
    approxDistance: "About 2 km away",
    tasksHappyToDo: ["Visiting", "Reaching things down", "Sitting with you"],
    availability: "Most afternoons",
    certificates: [{ name: "First aid certificate", selfReported: true }],
  },
};
