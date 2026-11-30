import { MesInvalido } from './errores.js';

const FORMATO = /^(\d{4})-(0[1-9]|1[0-2])$/;

/** Primer y último día de un mes `AAAA-MM`, como `AAAA-MM-DD`. */
export function rangoDelMes(mes: string): { desde: string; hasta: string } {
  const partes = FORMATO.exec(mes);
  if (!partes) throw new MesInvalido(mes);
  const ultimo = new Date(Date.UTC(Number(partes[1]), Number(partes[2]), 0)).getUTCDate();
  return { desde: `${mes}-01`, hasta: `${mes}-${String(ultimo).padStart(2, '0')}` };
}
