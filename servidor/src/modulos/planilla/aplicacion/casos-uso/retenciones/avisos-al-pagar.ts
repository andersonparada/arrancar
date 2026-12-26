import { TEXTOS_DE_LA_RETENCION, TEXTOS_TRAS_PAGAR } from '../../../dominio/embargos/avisos-de-la-retencion.js';
import { motivosPorInformar } from '../../../dominio/embargos/seguimiento-de-la-retencion.js';
import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import type { LineaConEstado } from './estado-de-las-retenciones.js';

const REVISE: AvisoDePago = {
  codigo: 'revise_el_recibo',
  detalle: 'Antes de entregar, revise que el recibo esté correcto; si hay un error, anule el pago.',
};

const SIN_COBRAR = {
  codigo: 'trabajador_sin_cobrar',
  antes: 'El trabajador todavía no ha cobrado este recibo: si hay un error, aún se puede anular la planilla.',
  despues:
    'El trabajador todavía no ha cobrado este recibo. Si hay un error y no ha entregado este dinero, anule primero ' +
    'este pago para poder anular la planilla.',
};

const ALIMENTOS_SIN_CABER: AvisoDePago = {
  codigo: 'alimentos_sin_caber',
  detalle: 'En ese período una pensión de alimentos no cupo entera: avise al juzgado.',
};

const FALTA_INFORMAR: AvisoDePago = {
  codigo: 'falta_informar_al_juzgado',
  detalle: 'Todavía no consta que se haya informado al juzgado: anote el informe en la orden.',
};

const faltaInformar = ({ linea, presentacion, estado, avisos }: LineaConEstado): boolean => {
  const { clase, monto } = linea;
  return motivosPorInformar({ clase, monto, ...presentacion }, { estado, avisos }).length > 0;
};

const LIBERADO_EN_PARTE: AvisoDePago = {
  codigo: 'liberado_en_parte',
  detalle: 'No todo lo autorizado a liberar salió en este pago: revise en la lista lo que queda.',
};

const quedoLiberado = ({ linea, estado }: LineaConEstado): boolean => estado.liberada.monto < linea.liberable;

/** Si se pidió pagar algo liberado y hoy sale menos de lo autorizado, se dice. */
export const avisosDeLoLiberado = (
  elegidas: readonly LineaConEstado[],
  liberadas: readonly string[] = [],
): AvisoDePago[] =>
  elegidas.some((elegida) => liberadas.includes(elegida.linea.lineaId) && quedoLiberado(elegida))
    ? [LIBERADO_EN_PARTE]
    : [];

type Momento = 'antes' | 'despues';

const TEXTOS: Record<Momento, typeof TEXTOS_DE_LA_RETENCION> = {
  antes: TEXTOS_DE_LA_RETENCION,
  despues: TEXTOS_TRAS_PAGAR,
};

/** Solo lo de un embargo lleva avisos; cada motivo sale una vez. */
function avisosDe(lineas: readonly LineaConEstado[], momento: Momento): AvisoDePago[] {
  const embargos = lineas.filter(({ presentacion }) => presentacion.referencia !== null);
  const medidos = new Set(embargos.flatMap(({ avisos }) => avisos));
  const sinCobrar = { codigo: SIN_COBRAR.codigo, detalle: SIN_COBRAR[momento] };
  return [
    ...[...medidos].map((codigo) => ({ codigo, detalle: TEXTOS[momento][codigo] })),
    ...(embargos.some(({ presentacion }) => !presentacion.cobrado) ? [sinCobrar] : []),
    ...(embargos.some(({ presentacion }) => presentacion.alimentosSinCaber) ? [ALIMENTOS_SIN_CABER] : []),
    ...(embargos.some(faltaInformar) ? [FALTA_INFORMAR] : []),
  ];
}

/** Lo que conviene mirar de una línea antes de decidir si se entrega: va en la lista y en la ventana de pago. */
export const avisosDeLaLinea = (linea: LineaConEstado): AvisoDePago[] => avisosDe([linea], 'antes');

/** Lo que se avisa con el pago ya registrado (§43.6). */
export function avisosAlPagar(elegidas: readonly LineaConEstado[]): AvisoDePago[] {
  const hayEmbargo = elegidas.some(({ presentacion }) => presentacion.referencia !== null);
  return hayEmbargo ? [...avisosDe(elegidas, 'despues'), REVISE] : [];
}
