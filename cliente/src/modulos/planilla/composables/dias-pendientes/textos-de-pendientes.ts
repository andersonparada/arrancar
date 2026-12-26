import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type * as api from '../../servicios/dias-de-cuadrilla.tipos';
import { diaCorto, enPlural } from '../dia/textos-del-dia';

const personas = (n: number) => `${n} ${n === 1 ? 'persona' : 'personas'}`;
const POR = { dia: 'por día', hora: 'por hora', destajo: '' } as const;

/** Solo lo del período de la planilla: los pendientes de su fecha y los precios que faltan desde antes de que cierre. */
export function delPeriodo(
  pendientes: api.PendientesDeDias,
  { desde, hasta }: { desde: string; hasta: string },
): api.PendientesDeDias {
  return {
    precios: pendientes.precios.filter((p) => p.desde <= hasta),
    porAtender: pendientes.porAtender.filter((p) => p.fecha >= desde && p.fecha <= hasta),
  };
}

/** Las unidades u horas anotadas; el pago por día no las tiene. */
function cuantoEspera({ forma, unidad, cantidad }: api.PrecioPendiente): string {
  if (cantidad === null || forma === 'dia') return '';
  const nombre = forma === 'hora' ? 'hora' : (unidad ?? 'tarea');
  return `, ${Number(cantidad)} ${enPlural(nombre, Number(cantidad))}`;
}

/** «Corte, por caja (Santa Rosa): 12 personas, 180 cajas, desde el 14/01/2027». */
export function textoDePrecio(precio: api.PrecioPendiente, finca: string | null): string {
  const como = precio.forma === 'destajo' ? `por ${precio.unidad ?? 'tarea'}` : POR[precio.forma];
  const donde = finca ? ` (${finca})` : '';
  return `${precio.labor}, ${como}${donde}: ${personas(precio.personas)}${cuantoEspera(precio)}, desde el ${formatearFecha(precio.desde)}.`;
}

const CAUSAS: Record<api.CausaDeRevision, (horas: number) => string> = {
  descanso_o_asueto: () => 'trabajó en día de descanso o asueto',
  horas_sobre_el_maximo: (h) => `${h} h pasan del máximo del día`,
  horas_en_labor_peligrosa: (h) => `${h} h extra en una labor peligrosa`,
  horas_extra_con_tareas: (h) => `${h} h extra el mismo día de una tarea`,
  horas_antes_del_limite: (h) => `${h} h después de la salida`,
};

/** En un día mixto, lo producido ya lleva su recargo: si las extra fueron de la tarea, se pagarían dos veces. */
const YA_CON_RECARGO =
  '. Fue descanso o asueto y lo producido ya se paga con recargo: si las horas extra fueron de la tarea, no las pague otra vez';

const QUE_FALTA = {
  sin_cantidad: 'falta la cantidad',
  sin_jornal: 'no tiene jornal pactado: póngaselo y vuelva a guardar el día',
  sin_labor: 'vino y quedó sin labor',
} as const;

export function queHayQueHacer(pendiente: api.PorAtender): string {
  if (pendiente.tipo !== 'por_revisar') return QUE_FALTA[pendiente.tipo];
  // El servidor puede traer una causa que esta versión de la pantalla todavía no conoce.
  const texto = CAUSAS[pendiente.causa!]?.(Number(pendiente.horas ?? 0)) ?? 'hay algo por revisar';
  if (pendiente.semana) {
    const { lleva, limite } = pendiente.semana;
    return `${texto}; lleva ${Number(lleva)} de ${Number(limite)} en la semana`;
  }
  return pendiente.enDescanso && pendiente.causa === 'horas_extra_con_tareas' ? `${texto}${YA_CON_RECARGO}` : texto;
}

export const tituloDePendiente = (p: api.PorAtender): string => `${p.nombre} · ${diaCorto(p.fecha)} · ${p.cuadrilla}`;

/** Por fecha y por nombre, para atender en orden. */
export const enOrden = (lista: readonly api.PorAtender[]): api.PorAtender[] =>
  [...lista].sort((a, b) => a.fecha.localeCompare(b.fecha) || a.nombre.localeCompare(b.nombre, 'es'));
