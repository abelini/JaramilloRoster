/** Tipo de reunión de la congregación. */
export interface MeetingType {
  id: number;
  code: string;
  label: string;
}

/** Rol exigido por un tipo de reunión. */
export interface MeetingTypeRole {
  meetingTypeId: number;
  roleId: number;
}
