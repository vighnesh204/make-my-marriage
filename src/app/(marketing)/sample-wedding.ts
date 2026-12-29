export type TaskStatus = "To Do" | "In Progress" | "Completed";
type Invitation = { guest: string; events: string } & (
  | { status: "Pending"; attending: null }
  | { status: "Attending"; attending: number }
  | { status: "Not Attending"; attending: 0 }
);

export type RsvpStatus = Invitation["status"];

export const SAMPLE_WEDDING = {
  couple: "Aarav & Meera",
  date: "14 December",
  celebrationDates: "12–14 December",
  city: "Udaipur",
  daysUntilWedding: 42,
  invitations: 186,
  peopleAttending: 328,
  tasksCompleted: 24,
  totalTasks: 36,
  recordedExpenses: "₹8,45,000",
} as const;

export const EVENTS = [
  { name: "Haldi", date: "12 Dec", time: "11:00 AM", venue: "Courtyard Lawn" },
  { name: "Mehendi", date: "12 Dec", time: "4:00 PM", venue: "Garden Pavilion" },
  { name: "Sangeet", date: "13 Dec", time: "7:30 PM", venue: "Grand Ballroom" },
  { name: "Wedding Ceremony", date: "14 Dec", time: "10:30 AM", venue: "Heritage Mandap", featured: true },
  { name: "Reception", date: "14 Dec", time: "7:00 PM", venue: "Palace Gardens" },
];

export const FAMILY_TASKS = [
  ["Aarav", "Finalize venue", "Completed"],
  ["Meera", "Review guest list", "In Progress"],
  ["Dad", "Confirm catering", "Completed"],
  ["Mom", "Prepare invitations", "In Progress"],
  ["Riya", "Coordinate decorations", "To Do"],
] satisfies [string, string, TaskStatus][];

export const SAMPLE_TASKS = [
  ["Finalize Sangeet playlist", "Meera · Due 20 Nov", "Completed"],
  ["Choose reception flowers", "Aarav · Due 28 Nov", "To Do"],
] satisfies [string, string, TaskStatus][];

// Each invitation can represent several attendees. Pending invitations have no headcount yet.
export const INVITATIONS = [
  { guest: "Vikram & Priya Mehta", events: "All 5 events", status: "Attending", attending: 2 },
  { guest: "Rohan Deshmukh", events: "Sangeet, Wedding", status: "Not Attending", attending: 0 },
  { guest: "Aditi Nair", events: "Reception", status: "Pending", attending: null },
] satisfies Invitation[];
