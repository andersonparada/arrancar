import { ASUETO_DE_COMISION } from './calculo/comision.js';
import type { LineaCalculada } from './calculo/salida.js';

/** El asueto de comisión de un recibo (centavos). */
export interface AsuetoEnRecibo {
  trabajadorId: string;
  fecha: string;
  monto: number;
}

export const asuetosDelRecibo = (trabajadorId: string, lineas: readonly LineaCalculada[]): AsuetoEnRecibo[] =>
  lineas
    .filter(({ claveDeSistema }) => claveDeSistema === ASUETO_DE_COMISION)
    .map(({ fechaDelAsueto, monto }) => ({ trabajadorId, fecha: fechaDelAsueto!, monto }));

function porFecha(asuetos: readonly AsuetoEnRecibo[]): Map<string, number> {
  const suma = new Map<string, number>();
  for (const { trabajadorId, fecha, monto } of asuetos) {
    const llave = `${trabajadorId}|${fecha}`;
    suma.set(llave, (suma.get(llave) ?? 0) + monto);
  }
  return suma;
}

/** Las personas a quienes, de algún asueto, la cuenta de hoy les da otro monto que el que trae su recibo. */
export function conAsuetoDistinto(guardados: readonly AsuetoEnRecibo[], deHoy: readonly AsuetoEnRecibo[]): string[] {
  const antes = porFecha(guardados);
  const ahora = porFecha(deHoy);
  const llaves = [...new Set([...antes.keys(), ...ahora.keys()])];
  const distintas = llaves.filter((llave) => (antes.get(llave) ?? 0) !== (ahora.get(llave) ?? 0));
  return [...new Set(distintas.map((llave) => llave.split('|')[0]!))];
}
