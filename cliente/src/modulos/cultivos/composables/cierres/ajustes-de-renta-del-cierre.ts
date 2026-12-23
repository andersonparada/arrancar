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

/** El aviso de una renta anotada hace mucho: no bloquea y el precio sigue editable. */
export const avisoDeDevengoAntiguo = (ajuste: AjusteDeRenta): string =>
  `La última renta anotada es del mes de ${formatearMes(ajuste.mesDelUltimoDevengo)}; revise el precio.`;

/** Cómo se reconoce el contrato: por su arrendante y su número, no por su lugar en la lista. */
export const rotuloDelContrato = (ajuste: Pick<AjusteDeRenta, 'arrendante' | 'numeroDeContrato'>): string =>
  `${ajuste.arrendante}, contrato ${ajuste.numeroDeContrato}`;

const ORIGEN_DEL_PRECIO = {
  cosecha_reciente: 'precio en finca de la cosecha más reciente',
  referencia: 'precio de referencia vigente hoy',
  ultimo_devengo: 'último precio anotado',
} as const;

/** Qué precio se registra si no se anota otro, y de dónde sale; si no hay ninguno, lo dice. */
export function ayudaDelPrecio({ precioPropuesto }: AjusteDeRenta): string {
  if (!precioPropuesto) return 'No hay un precio anterior: anótelo.';
  const origen = ORIGEN_DEL_PRECIO[precioPropuesto.origen];
  return `Si lo deja vacío se usa ${formatearMonto(precioPropuesto.valor)}: ${origen}.`;
}

/** El precio propuesto como texto del campo; vacío si no hay. */
export const precioDelCampo = ({ precioPropuesto }: AjusteDeRenta): string =>
  precioPropuesto ? String(Number(precioPropuesto.valor)) : '';

/** Lo que se quita por anotado de más, en la unidad de la renta; el monto solo si el servidor lo mandó (`costos.ver`). */
export function textoDeReversion(ajuste: AjusteDeRenta): string {
  const cantidad = formatearCantidad(ajuste.cantidad.replace('-', ''), ajuste.unidad);
  const porcentaje = ajuste.porcentaje === null ? '' : ` frente al ${Number(ajuste.porcentaje)} % de lo cosechado`;
  const monto = ajuste.monto === null ? '' : `, por ${formatearMonto(ajuste.monto.replace('-', ''))}`;
  return `Se quitan ${cantidad} de ${ajuste.articuloNombre} de renta anotada de más${porcentaje}${monto}.`;
}
