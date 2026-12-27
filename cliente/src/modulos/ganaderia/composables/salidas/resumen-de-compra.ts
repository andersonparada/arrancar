import { resumenDeCabezasCompradas } from './cabezas-de-compra';
import type { EdicionDeCompra } from './edicion-de-compra';
import { cuantosAnimales, frasePorSexo } from './edicion-de-numeros';

/** Los nombres que el resumen necesita, ya resueltos. */
export interface NombresDeLaCompra {
  finca: string | null;
  vendedor: string | null;
  potrero?: string | null;
}

/** La frase que explica qué va a pasar al guardar, para verla antes de tocar el botón. */
export function resumenDeCompra(edicion: EdicionDeCompra, nombres: NombresDeLaCompra): string {
  const vendedor = nombres.vendedor ?? (edicion.proveedor.trim() || 'el vendedor');
  if (edicion.porCabezas) return resumenDeCabezasCompradas(edicion.lineas, vendedor);
  const hembras = edicion.animales.filter((fila) => fila.sexo === 'hembra').length;
  const machos = edicion.animales.length - hembras;
  const potrero = nombres.potrero ? `, potrero ${nombres.potrero}` : '';
  const finca = nombres.finca ? ` a la finca ${nombres.finca}${potrero}` : '';
  const cuantos = frasePorSexo(hembras, machos);
  const [verbo, comprados] = edicion.animales.length === 1 ? ['Se dará', 'comprado'] : ['Se darán', 'comprados'];
  return `${verbo} de alta ${cuantosAnimales(edicion.animales.length)} (${cuantos}) ${comprados} a ${vendedor}${finca}.`;
}
