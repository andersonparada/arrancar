/** Lo que se dice de los costos por poner al día. Sin Vue. */
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { LoteConCostosPendientes } from '../../servicios/costos.api';

const lotesDe = (cantidad: number): string => (cantidad === 1 ? '1 lote' : `${cantidad} lotes`);

export const fraseDePendientes = (cantidad: number): string =>
  `Cambió el costo de lo ya usado en ${lotesDe(cantidad)} (una compra anotada después, un flete, una rebaja u otro lote anotado con la misma fecha).`;

/** «Q 37.50 más»: se dice si el costo sube o baja, sin signos. */
export function textoDelCambio(monto: string): string {
  const valor = Number(monto);
  if (valor === 0) return 'Sin cambio en el total';
  return `${formatearMonto(Math.abs(valor).toFixed(2))} ${valor > 0 ? 'más' : 'menos'}`;
}

const enCentavos = (monto: string): number => Math.round(Number(monto) * 100);

/** Lo que sube y lo que baja por separado: uno no esconde al otro. */
function cambiosDe(pendientes: LoteConCostosPendientes[]): string {
  const centavos = pendientes.map(({ monto }) => enCentavos(monto));
  const suma = (lista: number[]) => lista.reduce((total, uno) => total + uno, 0);
  const partes = [suma(centavos.filter((c) => c > 0)), suma(centavos.filter((c) => c < 0))];
  const escritas = partes.filter((parte) => parte !== 0).map((parte) => textoDelCambio((parte / 100).toFixed(2)));
  return escritas.length ? escritas.join(' y ') : 'sin cambio en el total';
}

/** El resumen de lo que va a pasar, para confirmar. */
export const resumenDePuestaAlDia = (pendientes: LoteConCostosPendientes[]): string =>
  `Cambia el costo de ${lotesDe(pendientes.length)}: ${cambiosDe(pendientes)}. ` +
  'La diferencia pasa a lo que queda en bodega y a lo que ya salió; las cantidades no cambian. ' +
  'Después se puede deshacer.';

/** Si la cadena no terminó, se dice qué hacer. */
export const loQueQueda = (lotesPendientes: number): string | null =>
  lotesPendientes === 0
    ? null
    : `Todavía falta poner al día ${lotesDe(lotesPendientes)}. Pulse «Poner al día» otra vez.`;

/** El permiso se nombra como en el catálogo: asignar las bodegas una por una no lo da. */
export const COMO_PODER_PONER_AL_DIA =
  'Para poner al día hace falta el permiso «Ver y usar todas las bodegas de la empresa». ' +
  'Pídaselo a quien administra los usuarios.';

export const tituloDeLoteConCostos = ({ numero, recetaNombre }: LoteConCostosPendientes): string =>
  `Lote n.º ${numero} · ${recetaNombre}`;
