// Preserve SQLite TEXT values verbatim. Date parsing and numeric interpretation
// belong to the reports that define their meaning, not this access layer.
export interface Saw {
  id: string;
  sawNumber: string;
  dateAdded: string;
  dateRemoved: string;
  lastServiceDate: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  sawLength: string | null;
}

export interface Form {
  id: string;
  date: string;
  userId: string;
  updatedAt: string | null;
}

export interface Comment {
  id: string;
  createdAt: string | null;
  updatedAt: string | null;
  formType: string;
  name: string;
  description: string;
  parentId: string | null;
}

export interface SawChangeVertical {
  formId: string;
  sawId: string;
  commentId: string | null;
  commentName: string | null;
  timeOn: string;
  timeOff: string;
  extraComment: string;
  deviation: string;
  changedEarly: boolean | null;
  position: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  // LEFT JOIN preserves changes without a taxonomy match. Legacy name fallback.
  commentLabel: string | null;
  commentDescription: string | null;
}

export interface SawChangeHorizontal extends SawChangeVertical {
  benchman: string;
  fitter: string;
}
