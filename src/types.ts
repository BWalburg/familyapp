export interface Task {
  id: string;
  title: string;
  area: string;
  type: "weekly" | "daily" | "school" | "special";
  assignee: string;
  due: string;
  dayOfWeek?: number;
  status: "open" | "inprogress" | "submitted" | "approved" | "rejected";
  photo?: string | null;
  photoUrl?: string | null;
  priority?: string;
  submittedAt?: string | null;
  rejectedReason?: string | null;
}

export interface SpecialTask extends Task {
  type: "special";
  createdBy?: string;
  createdAt?: number | null;
  timeLimitHours?: number | null;
}

export interface GameStateItem {
  xp: number;
  streak: number;
  lastActive: string;
}

export interface WalburgEntry {
  id: string | number;
  text: string;
  category: string;
  author: string;
  authorColor: string;
  authorAvatar: string;
  createdAt: string;
}

export interface RotationScores {
  [rotIdx: number]: {
    [childId: string]: { xp: number; tasks: number; special: number; streak: number };
  };
}
