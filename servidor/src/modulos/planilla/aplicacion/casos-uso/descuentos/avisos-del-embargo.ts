import { esAlimentosVigentes } from '../../../dominio/calculo/orden-de-embargos.js';
import { esEmbargo } from '../../../dominio/datos-de-descuento.js';
import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import type { DescuentoDto } from '../../dto/descuento.dto.js';
import type { ConsultasDeDescuentos, RelacionAnteElEmbargo } from '../../puertos/puertos-de-descuentos.js';

/** Los avisos de un embargo y el motivo que queda en la auditoría (rastro para el pago, PL-8b). */
export interface AvisosDelEmbargo {
  avisos: AvisoDePago[];
  motivo: string | null;
}

const MOTIVO_POR_PAGAR = 'Embargo registrado con un finiquito aprobado y sin pagar';
const MOTIVO_PAGADO = 'Embargo notificado antes del pago del finiquito y no retenido en él';

const enDiaMesAnio = (fecha: string): string => fecha.split('-').reverse().join('/');

const AVISO_DE_NOTIFICACION_ANTERIOR: AvisoDePago = {
  codigo: 'embargo_notificado_antes_de_su_inicio',
  detalle:
    'La empresa recibió la orden antes de la fecha de inicio. Confirme que el juzgado fijó ese inicio; si no, use la fecha en que la recibió.',
};

const AVISO_DE_ALIMENTOS_ANTIGUOS: AvisoDePago = {
  codigo: 'alimentos_por_separar',
  detalle:
    'Por ser atrasos de más de seis meses, la planilla trata esta orden como embargo común: con un límite menor y sin tocar la indemnización. Si el oficio incluye también la pensión corriente o atrasos más recientes, regístrelos aparte. Si no separa los montos, pida aclaración al juzgado.',
};

const avisoPorPagar = (fin: string): AvisoDePago => ({
  codigo: 'embargo_tras_aprobar_el_finiquito',
  detalle: `Hay un finiquito aprobado sin pagar de la relación que terminó el ${enDiaMesAnio(fin)}. No lo pague: anule la aprobación y recalcule para retener lo que ordena el juzgado.`,
});

const avisoPagado = (fin: string): AvisoDePago => ({
  codigo: 'embargo_anterior_al_pago_del_finiquito',
  detalle: `La orden se notificó antes del pago del finiquito de la relación que terminó el ${enDiaMesAnio(fin)}, o el mismo día, y no se retuvo. La empresa puede tener que responder ante el juzgado. Consulte a su abogado e informe al juzgado la terminación.`,
});

/** La fecha de recepción de una continuación es la de la primera orden: siempre es anterior y nadie la escribió. */
const recibidaAntesDeSuInicio = ({ orden, fechaDeNotificacion, fechaDeInicio }: DescuentoDto): boolean =>
  !orden?.ordenOriginalId && (fechaDeNotificacion ?? fechaDeInicio) < fechaDeInicio;

/** Lo que dice la orden sin mirar finiquitos: notificada antes de su inicio o con alimentos de más de seis meses. */
function avisosDeLaOrden(orden: DescuentoDto): AvisoDePago[] {
  const { clase } = orden;
  return [
    ...(recibidaAntesDeSuInicio(orden) ? [AVISO_DE_NOTIFICACION_ANTERIOR] : []),
    ...(clase === 'embargo_alimentos' && !esAlimentosVigentes(orden) ? [AVISO_DE_ALIMENTOS_ANTIGUOS] : []),
  ];
}

/** Los avisos de cada finiquito que la orden alcanza (o alcanzaba al notificarse) y el motivo de la auditoría. */
function avisosDeLosFiniquitos(relaciones: readonly RelacionAnteElEmbargo[]): AvisosDelEmbargo {
  const fines = (buscado: string) =>
    relaciones.flatMap(({ caso, fechaDeFin }) => (caso === buscado && fechaDeFin ? [fechaDeFin] : []));
  const porPagar = fines('por_pagar');
  const pagados = fines('pagado_con_orden_anterior');
  const motivos = [...(porPagar.length ? [MOTIVO_POR_PAGAR] : []), ...(pagados.length ? [MOTIVO_PAGADO] : [])];
  return {
    avisos: [...porPagar.map(avisoPorPagar), ...pagados.map(avisoPagado)],
    motivo: motivos.length === 0 ? null : motivos.join('. '),
  };
}

/**
 * Los avisos de un embargo recién registrado o corregido. Los de finiquitos (y su motivo) se calculan solo si hace falta
 * (`revisarFiniquitos`) y la orden alcanza la liquidación: con `no_alcanza`, recalcular no retendría nada.
 */
export async function avisosDelEmbargo(
  consultas: ConsultasDeDescuentos,
  datos: { orden: DescuentoDto; hoy: string; revisarFiniquitos: boolean },
): Promise<AvisosDelEmbargo> {
  const { orden, hoy, revisarFiniquitos } = datos;
  if (!esEmbargo(orden.clase)) return { avisos: [], motivo: null };
  const deLaOrden = avisosDeLaOrden(orden);
  if (!revisarFiniquitos || orden.enLaLiquidacion === 'no_alcanza') return { avisos: deLaOrden, motivo: null };
  const relaciones = await consultas.finiquitosAnteElEmbargo({
    trabajadorId: orden.trabajadorId,
    fechaDeInicio: orden.fechaDeInicio,
    fechaDeNotificacion: orden.fechaDeNotificacion ?? orden.fechaDeInicio,
    hoy,
    descuentoId: orden.id,
  });
  const { avisos, motivo } = avisosDeLosFiniquitos(relaciones);
  return { avisos: [...avisos, ...deLaOrden], motivo };
}

/** Lo que de una orden cambia cuánto se retiene de una liquidación. */
const CAMPOS_DE_LA_RETENCION = [
  'forma',
  'cuota',
  'porcentaje',
  'montoTotal',
  'fechaDeInicio',
  'fechaDeNotificacion',
  'enLaLiquidacion',
  'montoEnLaLiquidacion',
  'alcanzaAguinaldoYBono14',
  'incluyeBonificacion',
  'alcanzaIndemnizacion',
  'alimentosAtrasadosDesde',
  'clase',
] as const;

export const cambiaLaRetencion = (antes: DescuentoDto, despues: DescuentoDto): boolean =>
  CAMPOS_DE_LA_RETENCION.some((campo) => antes[campo] !== despues[campo]);
