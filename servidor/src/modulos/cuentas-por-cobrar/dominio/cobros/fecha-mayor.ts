/** La posterior de dos fechas `aaaa-mm-dd`: ninguna reversa sale antes de lo que revierte. */
export const laFechaMayor = (una: string, otra: string): string => (una > otra ? una : otra);
