/** Día de la semana vigente de un tipo de reunión (1 = lunes ... 7 = domingo). */
export interface MeetingSchedule {
  meetingTypeId: number;
  weekday: number;
  effectiveFrom: string;
}
