/**
 * Qué se paga con las líneas elegidas: el monto lo pone el servidor (lo que no está en disputa) y de quien paga queda lo
 * que ya había hecho sobre ese dinero (`docs/modulos/diseno-planilla.md` §43.16 B). La base lo vuelve a comprobar.
 */
import { esEmbargo } from '../datos-de-descuento.js';
import {
  COINCIDENCIAS_AL_PAGAR,
  type CoincidenciaAlPagar,
  type SeparacionDelPago,
} from './datos-de-pago-de-retencion.js';
import {
  ExcepcionAparte,
  FaltaElMotivoDeLaExcepcion,
  LiberacionFrenadaEnParte,
  LiberadoNoPagable,
  PagaOtraPersona,
  PagoDeRetencionInvalido,
  RetencionNoPagable,
  type CodigoDeImpedimento,
} from './errores-de-pago-de-retencion.js';
import type { EstadoDeLaLinea, Impedimento } from './partes-de-la-retencion.js';
import type { LineaRetenida } from './retencion.js';

export interface LineaElegida {
  linea: LineaRetenida;
  estado: EstadoDeLaLinea;
  beneficiarioId: string | null;
  localidadId: string;
  grupoDePagoId: string;
  /** Qué partes de la línea se pidió pagar. */
  partes: { sinDisputa: boolean; liberada: boolean };
}

export interface RenglonPorPagar {
  lineaId: string;
  descuentoId: string;
  localidadId: string;
  grupoDePagoId: string;
  montoCentavos: number;
  enDisputaCentavos: number;
  /** La liberación con la que sale; nula en la parte sin disputa. */
  autorizacionId: string | null;
}

export interface PagoPreparado {
  deEmbargo: boolean;
  beneficiarioId: string;
  /** El embargo que se paga; en lo demás, el primero: de él sale el nombre del beneficiario. */
  descuentoId: string;
  montoCentavos: number;
  coincidencias: CoincidenciaAlPagar[];
  separacion: SeparacionDelPago;
  motivoDeSeparacion: string | null;
  renglones: RenglonPorPagar[];
}

const CODIGO_DEL_IMPEDIMENTO: Readonly<Record<Exclude<Impedimento, 'tras_el_cese'>, CodigoDeImpedimento>> = {
  orden_por_completar: 'orden_por_completar',
  entrega_sin_decir: 'entrega_no_lo_dice',
  orden_por_error: 'orden_por_error',
  destino_no_deja_pagar: 'destino_no_deja_pagar',
};

/** @throws RetencionNoPagable o PagaOtraPersona */
function exigirSinDisputa({ estado, linea }: LineaElegida, sinExcepcion: boolean): void {
  const { sinDisputa } = estado;
  if (sinDisputa.monto <= 0) throw new RetencionNoPagable('ya_no_esta_en_disputa');
  if (!sinDisputa.puedePagar) {
    throw new PagaOtraPersona(linea.coincidencias as CoincidenciaAlPagar[], sinExcepcion);
  }
}

/** Explica por qué lo que se pidió pagar con liberación ya no sale así. @throws LiberadoNoPagable */
function exigirLiberada({ estado, linea }: LineaElegida): void {
  const { liberada, enDisputa } = estado;
  if (liberada.porQueNo.length > 0) throw new LiberadoNoPagable('paga_quien_libero');
  if (liberada.monto > 0) return;
  if (estado.seLiberaHoy !== null) throw new LiberacionFrenadaEnParte(estado.seLiberaHoy);
  const enDisputaSinSalir = enDisputa - linea.pagadoLiberado;
  throw new LiberadoNoPagable(enDisputaSinSalir > 0 ? 'liberacion_ya_no_sirve' : 'ya_no_esta_en_disputa');
}

/** @throws RetencionNoPagable, PagaOtraPersona, LiberadoNoPagable o LiberacionFrenadaEnParte */
function exigirPagable(elegida: LineaElegida, sinExcepcion: boolean): void {
  if (elegida.beneficiarioId === null) throw new RetencionNoPagable('retencion_sin_beneficiario');
  const { impedimento } = elegida.estado;
  if (impedimento !== null && impedimento !== 'tras_el_cese') {
    throw new RetencionNoPagable(CODIGO_DEL_IMPEDIMENTO[impedimento]);
  }
  if (elegida.partes.sinDisputa) exigirSinDisputa(elegida, sinExcepcion);
  if (elegida.partes.liberada) exigirLiberada(elegida);
}

/** Un pago va a un solo beneficiario; el de embargo, además, a una sola orden. @throws PagoDeRetencionInvalido */
function exigirUnSoloDestino(elegidas: readonly LineaElegida[]): void {
  const embargos = elegidas.filter(({ linea }) => esEmbargo(linea.clase));
  if (new Set(elegidas.map(({ beneficiarioId }) => beneficiarioId)).size > 1) {
    throw new PagoDeRetencionInvalido('Un pago va a un solo beneficiario: elija líneas del mismo.');
  }
  const unaOrden = new Set(embargos.map(({ linea }) => linea.descuentoId)).size === 1;
  if (embargos.length > 0 && (embargos.length !== elegidas.length || !unaOrden)) {
    throw new PagoDeRetencionInvalido('Un pago de embargo lleva las líneas de una sola orden.');
  }
}

function renglonesDe({ linea, estado, localidadId, grupoDePagoId, partes }: LineaElegida): RenglonPorPagar[] {
  const comun = {
    lineaId: linea.lineaId,
    descuentoId: linea.descuentoId,
    localidadId,
    grupoDePagoId,
    enDisputaCentavos: estado.enDisputa,
  };
  const libre = partes.sinDisputa ? [{ ...comun, montoCentavos: estado.sinDisputa.monto, autorizacionId: null }] : [];
  const liberados = partes.liberada ? estado.porLiberacion : [];
  return [
    ...libre,
    ...liberados.map(({ autorizacionId, monto }) => ({ ...comun, montoCentavos: monto, autorizacionId })),
  ];
}

const enSuOrden = (hechas: readonly string[]): CoincidenciaAlPagar[] =>
  COINCIDENCIAS_AL_PAGAR.filter((coincidencia) => hechas.includes(coincidencia));

/**
 * Las coincidencias se anotan sobre todo el dinero; la excepción la piden solo las de la parte sin disputa y no cabe en
 * un pago con algo liberado. @throws FaltaElMotivoDeLaExcepcion o ExcepcionAparte
 */
function separacionDe(
  elegidas: readonly LineaElegida[],
  motivo: string | null,
): Pick<PagoPreparado, 'coincidencias' | 'separacion' | 'motivoDeSeparacion'> {
  const embargos = elegidas.filter(({ linea }) => esEmbargo(linea.clase));
  const coincidencias = enSuOrden(embargos.flatMap(({ linea }) => linea.coincidencias));
  const propias = embargos.filter(({ partes }) => partes.sinDisputa);
  if (!propias.some(({ estado }) => estado.sinDisputa.porQueNo.length > 0)) {
    return { coincidencias, separacion: 'cumplida', motivoDeSeparacion: null };
  }
  if (elegidas.some(({ partes }) => partes.liberada)) throw new ExcepcionAparte();
  if (motivo === null || motivo.trim() === '') throw new FaltaElMotivoDeLaExcepcion();
  return { coincidencias, separacion: 'excepcion', motivoDeSeparacion: motivo.trim() };
}

/** @throws RetencionNoPagable, PagaOtraPersona, PagoDeRetencionInvalido o FaltaElMotivoDeLaExcepcion */
export function prepararPago(
  elegidas: readonly LineaElegida[],
  { motivo, sinExcepcion }: { motivo: string | null; sinExcepcion: boolean },
): PagoPreparado {
  for (const elegida of elegidas) exigirPagable(elegida, sinExcepcion);
  exigirUnSoloDestino(elegidas);
  const primera = elegidas[0]!;
  const renglones = elegidas.flatMap(renglonesDe);
  return {
    deEmbargo: esEmbargo(primera.linea.clase),
    beneficiarioId: primera.beneficiarioId!,
    descuentoId: primera.linea.descuentoId,
    montoCentavos: renglones.reduce((suma, { montoCentavos }) => suma + montoCentavos, 0),
    ...separacionDe(elegidas, motivo),
    renglones,
  };
}
