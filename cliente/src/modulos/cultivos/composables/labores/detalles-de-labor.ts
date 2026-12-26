import { anioConNumero } from '@/modulos/core/utilidades/numero-con-anio';
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { aCentavos, centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearCantidad, formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Labor } from '../../servicios/labores.api';

/** Cómo se llama cada origen de una fila del auxiliar de costos. */
export const OPCIONES_DE_ORIGEN_DE_COSTO: Record<string, string> = {
  saldo_inicial: 'Saldo inicial',
  jornales: 'Jornales',
  planilla: 'Mano de obra de la planilla',
  insumos: 'Insumos',
  asignacion: 'Asignación de costos',
  reparto: 'Reparto de costos comunes',
  depreciacion: 'Depreciación',
  renta_en_especie: 'Renta que se paga con cosecha',
  recalculo_de_insumos: 'Recálculo de insumos',
  cosecha: 'Cosecha (pasó a bodega)',
  perdida: 'Pérdida',
  liquidacion: 'Liquidación',
  traslado_a_activo: 'Traslado a activo fijo',
  traslado_entre_ciclos: 'Traslado entre ciclos',
  deterioro_del_ciclo: 'Deterioro al cerrar la siembra',
  ajuste_de_renta: 'Ajuste de la renta al cerrar',
};

/** El número que ve el operador: «2026-15» para la labor 15 del año. */
export const numeroDeLabor = (labor: Pick<Labor, 'anio' | 'numero'>): string => anioConNumero(labor.anio, labor.numero);

/**
 * El costo que el auxiliar carga y revierte: jornales más prestaciones y cuotas patronales (en centavos, sin errores de
 * redondeo). Es `null` si el servidor no mandó costos (quien no los ve).
 */
export function costoTotalDeLabor(labor: Pick<Labor, 'costoDeJornales' | 'cargaLaboral'>): string | null {
  if (labor.costoDeJornales === null) return null;
  return centavosATexto((aCentavos(labor.costoDeJornales) ?? 0) + (aCentavos(labor.cargaLaboral ?? '0') ?? 0));
}

/** Anotada en «El día de la cuadrilla»: desde Cultivos no se anula ni lleva dinero. */
export const esDelDia = (labor: Pick<Labor, 'origenDeJornales'>): boolean => labor.origenDeJornales === 'planilla';

/** Lo propio de una labor del día. Sin Planilla activa no se nombra nada de ella. */
function detallesDelDia(labor: Labor, conPlanilla: boolean): DetalleDeRegistro[] {
  if (!esDelDia(labor)) return [];
  const cantidad = labor.unidades ? [{ etiqueta: 'Cantidad', valor: cantidadCon(labor) }] : [];
  if (!conPlanilla) return cantidad;
  return [...cantidad, { etiqueta: 'Se anotó en', valor: 'El día de la cuadrilla: corríjala allí', largo: true }];
}

const cantidadCon = ({ unidades, unidad }: Labor): string =>
  [formatearCantidad(unidades!), unidad].filter(Boolean).join(' ');

/**
 * La mano de obra del día que entra como estimada. Todavía no se sabe si esas labores ya se pagaron: solo se dice de
 * dónde sale la cifra y dónde se ve el pago. Solo llega con Planilla activa (sin ella el servidor no estima nada).
 */
export function textoDeLoEstimadoDelDia(cuantas: number): string {
  const labores = `${cuantas} ${cuantas === 1 ? 'labor' : 'labores'}`;
  const pago = cuantas === 1 ? 'ya se pagó' : 'ya se pagaron';
  return `La mano de obra de ${labores} de El día de la cuadrilla sale aquí como estimada. Si ${pago} se ve en Planilla.`;
}

/** Lo que muestra la tarjeta de una labor; el costo solo aparece si el servidor lo mandó (quien ve costos). */
export function resumenDeLabor(labor: Labor, conPlanilla = false): DetalleDeRegistro[] {
  const pago = esDelDia(labor) && conPlanilla ? ' · Lo paga Planilla' : '';
  const detalles: DetalleDeRegistro[] = [
    { etiqueta: 'Ciclo', valor: labor.cicloCodigo },
    { etiqueta: 'Fecha', valor: formatearFecha(labor.fecha) },
    { etiqueta: 'Jornales', valor: `${formatearCantidad(labor.jornales)}${pago}` },
    { etiqueta: 'Parcela', valor: labor.parcelaCodigo ?? 'Todo el ciclo' },
    ...detallesDelDia(labor, conPlanilla),
  ];
  const costo = costoTotalDeLabor(labor);
  if (costo !== null) detalles.push({ etiqueta: 'Costo', valor: formatearMonto(costo) });
  if (labor.estado === 'anulada')
    detalles.push({ etiqueta: 'Motivo de la anulación', valor: labor.motivoDeAnulacion ?? '—', largo: true });
  return detalles;
}

/** El título de la tarjeta: la labor y su número. */
export const tituloDeLabor = (labor: Labor): string => `${labor.tipoDeLaborNombre} · ${numeroDeLabor(labor)}`;

/** Lo que se le dice al operador antes de anular: qué pasa con la labor y con su costo. */
export function resumenDeAnulacionDeLabor(labor: Labor): string {
  const total = costoTotalDeLabor(labor);
  const costo = total === null ? '' : ` y se revierte su costo de ${formatearMonto(total)}`;
  return `La labor ${numeroDeLabor(labor)} del ${formatearFecha(labor.fecha)} queda anulada${costo}. No se borra: sigue en el historial con su motivo.`;
}
