import { numeroConAnio } from '@/modulos/core/utilidades/numero-con-anio';
import { nombreDelTipoDePlanilla } from '../planillas/detalles-de-planilla';
import type { ColumnaDelReporte, FilaDelReporte, TipoDeConcepto } from '../../servicios/reporte-de-planilla.api';
import type { EstadoDePlanilla, PlanillaDeLista } from '../../servicios/planillas.api';

/** Cómo se llama cada estado de la planilla en pantalla. */
export const NOMBRES_DE_ESTADO: Record<EstadoDePlanilla, string> = {
  borrador: 'Borrador',
  calculada: 'Calculada',
  aprobada: 'Aprobada',
  pagada: 'Pagada',
  anulada: 'Anulada',
};

const TITULOS_DE_GRUPO: Record<TipoDeConcepto, string> = {
  ingreso: 'Ingresos',
  descuento: 'Descuentos',
  aporte_patronal: 'Aportes de la empresa',
  provision: 'Provisiones',
};

/** Un grupo de columnas del mismo tipo, con su título para el encabezado de arriba. */
export interface GrupoDeColumnas {
  tipo: TipoDeConcepto;
  titulo: string;
  columnas: ColumnaDelReporte[];
}

/** Junta las columnas por tipo conservando el orden en que vienen (el servidor ya las ordena). */
export function agruparColumnas(columnas: ColumnaDelReporte[]): GrupoDeColumnas[] {
  const grupos: GrupoDeColumnas[] = [];
  for (const columna of columnas) {
    const ultimo = grupos[grupos.length - 1];
    if (ultimo?.tipo === columna.tipo) ultimo.columnas.push(columna);
    else grupos.push({ tipo: columna.tipo, titulo: TITULOS_DE_GRUPO[columna.tipo], columnas: [columna] });
  }
  return grupos;
}

/** El monto de un concepto en una fila; `null` si el recibo no lo tiene (se ve como un guion). */
export const montoDeCelda = (montos: FilaDelReporte['montos'], conceptoId: string): string | null =>
  montos[conceptoId] ?? null;

/** Las más recientes primero: por el fin del período y, si coincide, por su número. */
export function ordenarPlanillas(planillas: PlanillaDeLista[]): PlanillaDeLista[] {
  return [...planillas].sort((a, b) => b.hasta.localeCompare(a.hasta) || b.numero - a.numero);
}

/** El texto del selector: «5-2026 · Ordinaria · Semanal · del 01/12/2026 al 07/12/2026 · Calculada». */
export function etiquetaDePlanilla(
  planilla: PlanillaDeLista,
  nombreDelGrupo: string | undefined,
  fecha: (valor: string) => string,
): string {
  const partes = [
    numeroConAnio(planilla.numero, planilla.anio),
    nombreDelTipoDePlanilla(planilla.tipo),
    nombreDelGrupo,
    `del ${fecha(planilla.desde)} al ${fecha(planilla.hasta)}`,
    NOMBRES_DE_ESTADO[planilla.estado],
  ];
  return partes.filter(Boolean).join(' · ');
}

/** Lo que hay que avisar antes de imprimir recibos de una planilla que todavía no es definitiva; `null` si no hace falta. */
export function avisoDeImpresion(estado: EstadoDePlanilla): string | null {
  if (estado === 'anulada') return 'Esta planilla está anulada: sus recibos no se pueden imprimir.';
  if (estado === 'borrador' || estado === 'calculada') {
    return 'Esta planilla todavía no está aprobada: si la empresa permite imprimirla así, los recibos saldrán marcados como «PROYECTO» y no sirven para pagar ni firmar.';
  }
  return null;
}

/** Los recibos solo se piden si la planilla no está anulada. */
export const puedeImprimirRecibos = (estado: EstadoDePlanilla): boolean => estado !== 'anulada';

/**
 * El botón de la ficha: el recibo se firma al pagar, así que sale con la planilla aprobada o pagada, y pide los mismos
 * permisos que el de Reportes.
 */
export const seImprimenRecibosEnLaFicha = (
  estado: EstadoDePlanilla | undefined,
  puede: (permiso: string) => boolean,
): boolean =>
  (estado === 'aprobada' || estado === 'pagada') &&
  permisosQueFaltanDelReporte(puede) === null &&
  puede('planilla.planillas.ver');

const MENSAJES_DE_IMPRESION: Record<string, string> = {
  demasiados_impresos_de_planilla: 'Se pidieron demasiados impresos seguidos. Espere un minuto y vuelva a intentarlo.',
  montos_sin_permiso: 'No tiene permiso para ver los montos de la planilla, así que no puede imprimirla.',
};

/** Lo que se le dice al usuario cuando el servidor rechaza el PDF o el Excel; sin código conocido, el mensaje del servidor. */
export const mensajeDeImpresion = (codigo: string | undefined, delServidor: string): string =>
  (codigo && MENSAJES_DE_IMPRESION[codigo]) || delServidor;

/** El `planilla` de la dirección, solo si es de una planilla conocida. */
export const planillaDeLaDireccion = (valor: unknown, planillas: PlanillaDeLista[]): string | undefined => {
  const id = Array.isArray(valor) ? valor[0] : valor;
  return typeof id === 'string' && planillas.some((p) => p.id === id) ? id : undefined;
};

const PERMISOS_DE_MONTOS = [
  ['planilla.montos.ver', 'Ver montos de la planilla'],
  ['planilla.reportes.ver', 'Ver reportes de planilla'],
] as const;

/** Lo que hay que pedir para ver este reporte, nombrando solo lo que falta; nulo si no falta nada. */
export function permisosQueFaltanDelReporte(puede: (permiso: string) => boolean): string | null {
  const faltan = PERMISOS_DE_MONTOS.filter(([permiso]) => !puede(permiso)).map(([, nombre]) => `«${nombre}»`);
  if (faltan.length === 0) return null;
  const cuantos = faltan.length === 1 ? 'el permiso' : 'los permisos';
  return `Este reporte es todo dinero. Pida a quien administra los roles ${cuantos} ${faltan.join(' y ')}.`;
}
