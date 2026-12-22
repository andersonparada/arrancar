import { formatearCantidad, formatearMes, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { AjusteDeRenta } from '../../servicios/cierres.api';

const MS_POR_DIA = 86_400_000;

/** Los días de `desde` a `hasta` (fechas `AAAA-MM-DD`). */
export const diasEntre = (desde: string, hasta: string): number =>
  Math.round((Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) / MS_POR_DIA);

/** El último día del mes que empieza en `mes` (`AAAA-MM-01`). */
export function ultimoDiaDelMes(mes: string): string {
  const [anio = 0, numero = 1] = mes.split('-').map(Number);
  return new Date(Date.UTC(anio, numero, 0)).toISOString().slice(0, 10);
}

/**
 * ¿Pasaron más de `dias` desde el último devengo hasta el cierre? El devengo es de un mes, así que se cuenta desde el
 * último día de ese mes. Con 0 el aviso está apagado.
 */
export function devengoAntiguo(ajuste: AjusteDeRenta, entrada: { fechaDelCierre: string; dias: number }): boolean {
  const { mesDelUltimoDevengo } = ajuste;
  if (entrada.dias <= 0 || ajuste.sentido !== 'devengar' || mesDelUltimoDevengo === null) return false;
  return diasEntre(ultimoDiaDelMes(mesDelUltimoDevengo), entrada.fechaDelCierre) > entrada.dias;
}

/** El aviso de un devengo viejo: no bloquea y el valor sigue editable. */
export const avisoDeDevengoAntiguo = (ajuste: AjusteDeRenta): string =>
  `El último devengo es del mes de ${formatearMes(ajuste.mesDelUltimoDevengo)}; revise el valor.`;

/** Cómo se reconoce el contrato: por su arrendante y su número, no por su lugar en la lista. */
export const rotuloDelContrato = (ajuste: Pick<AjusteDeRenta, 'arrendante' | 'numeroDeContrato'>): string =>
  `${ajuste.arrendante}, contrato ${ajuste.numeroDeContrato}`;

const ORIGEN_DEL_PRECIO = {
  cosecha_reciente: 'Precio en finca de la cosecha más reciente',
  referencia: 'Precio de referencia vigente hoy',
  ultimo_devengo: 'Precio del último devengo',
} as const;

/** Lo que se ofrece para valuar la renta que falta: el precio propuesto con su origen; nulo si no hay o no se puede ver. */
export function propuestaDeValor(ajuste: AjusteDeRenta): { valor: string; texto: string } | null {
  const { precioPropuesto } = ajuste;
  if (!precioPropuesto) return null;
  const valor = String(Number(precioPropuesto.valor));
  return { valor, texto: `${ORIGEN_DEL_PRECIO[precioPropuesto.origen]}: ${formatearMonto(precioPropuesto.valor)}` };
}

/** Lo que se revierte, en la unidad de la renta; el monto en quetzales solo si el servidor lo mandó (`costos.ver`). */
export function textoDeReversion(ajuste: AjusteDeRenta): string {
  const cantidad = formatearCantidad(ajuste.cantidad.replace('-', ''), ajuste.unidad);
  const porcentaje = ajuste.porcentaje === null ? '' : ` frente al ${Number(ajuste.porcentaje)} % de lo cosechado`;
  const monto = ajuste.monto === null ? '' : `, por ${formatearMonto(ajuste.monto.replace('-', ''))}`;
  return `Se revierten ${cantidad} de ${ajuste.articuloNombre} devengados de más${porcentaje}${monto}.`;
}
