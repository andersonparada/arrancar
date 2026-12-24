/** Los cuadres que comparten las empresas de la demo. */
import { efectoEnCentavos } from '../modulos/core/compartido/dominio/centavos.js';
import type { ClienteDeDemo } from './cliente.js';
import type { Diferencias } from './comparar.js';
import { reporteDeVentas, type Movimiento } from './lecturas.js';

/** El saldo al cierre de cada día, del primero al último. */
export function saldosPorDia(filas: Movimiento[]): number[] {
  const porFecha = new Map<string, number>();
  for (const { fecha, tipo, monto } of filas) {
    porFecha.set(fecha, (porFecha.get(fecha) ?? 0) + efectoEnCentavos(tipo, monto));
  }
  let saldo = 0;
  return [...porFecha].sort(([a], [b]) => a.localeCompare(b)).map(([, efecto]) => (saldo += efecto));
}

export async function comprobarNumeracion(cliente: ClienteDeDemo, d: Diferencias): Promise<void> {
  const { totales, secciones } = await reporteDeVentas(cliente, 'continuidad-de-numeracion');
  const faltantes = totales.find(({ clave }) => clave === 'faltantes')?.valor;
  d.exigir('faltan números en la numeración', Number(faltantes) === 0);
  const porRevisar = secciones.find(({ clave }) => clave === 'por-revisar')?.filas ?? [];
  d.exigir('hay documentos por revisar en la numeración', porRevisar.length === 0);
}
