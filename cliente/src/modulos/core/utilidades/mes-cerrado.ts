import { formatearMes } from './formato';

/**
 * Lo que la ficha sigue diciendo de lo registrado con su mes ya cerrado en Contabilidad; `null` si no fue así. No dice
 * que la partida exista: puede estar esperando en «Hechos sin partida».
 */
export function notaDeMesCerrado({
  fechaEmision,
  partidaEn,
}: {
  fechaEmision: string;
  partidaEn?: string | null | undefined;
}): string | null {
  if (!partidaEn) return null;
  const mes = (fecha: string) => formatearMes(fecha).split(' ')[0];
  return `Registrada con ${mes(fechaEmision)} ya cerrado. Su partida va en ${mes(partidaEn)}.`;
}
