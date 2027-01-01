/** El día de hoy en Guatemala (AAAA-MM-DD): con la hora universal, desde las 18:00 ya sería mañana. */
export const hoyEnGuatemala = (): string => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Guatemala' });
