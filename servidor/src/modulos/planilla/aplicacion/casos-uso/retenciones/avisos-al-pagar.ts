import { TEXTOS_DE_LA_RETENCION } from '../../../dominio/embargos/avisos-de-la-retencion.js';
import { motivosPorInformar } from '../../../dominio/embargos/seguimiento-de-la-retencion.js';
import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import type { LineaConEstado } from './estado-de-las-retenciones.js';

const REVISE: AvisoDePago = {
  codigo: 'revise_el_recibo',
  detalle: 'Revise que el recibo esté correcto: lo que entregue puede ser difícil de recuperar.',
};

const SIN_COBRAR: AvisoDePago = {
  codigo: 'trabajador_sin_cobrar',
  detalle: 'El trabajador todavía no ha cobrado este recibo: si hay un error, aún se puede anular la planilla.',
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

/** Lo que no impide pagar pero conviene mirar antes de entregar (§43.6). */
export function avisosAlPagar(elegidas: readonly LineaConEstado[]): AvisoDePago[] {
  const embargos = elegidas.filter(({ presentacion }) => presentacion.referencia !== null);
  if (embargos.length === 0) return [];
  const medidos = new Set(embargos.flatMap(({ avisos }) => avisos));
  return [
    ...[...medidos].map((codigo) => ({ codigo, detalle: TEXTOS_DE_LA_RETENCION[codigo] })),
    ...(embargos.some(({ presentacion }) => !presentacion.cobrado) ? [SIN_COBRAR] : []),
    ...(embargos.some(({ presentacion }) => presentacion.alimentosSinCaber) ? [ALIMENTOS_SIN_CABER] : []),
    ...(embargos.some(faltaInformar) ? [FALTA_INFORMAR] : []),
    REVISE,
  ];
}
