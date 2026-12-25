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
  FaltaElMotivoDeLaExcepcion,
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
}

export interface RenglonPorPagar {
  lineaId: string;
  descuentoId: string;
  localidadId: string;
  grupoDePagoId: string;
  montoCentavos: number;
  enDisputaCentavos: number;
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
function exigirPagable({ estado, linea, beneficiarioId }: LineaElegida, sinExcepcion: boolean): void {
  if (beneficiarioId === null) throw new RetencionNoPagable('retencion_sin_beneficiario');
  const { impedimento, sinDisputa } = estado;
  if (impedimento !== null && impedimento !== 'tras_el_cese') {
    throw new RetencionNoPagable(CODIGO_DEL_IMPEDIMENTO[impedimento]);
  }
  if (sinDisputa.monto <= 0) throw new RetencionNoPagable('ya_no_esta_en_disputa');
  if (!sinDisputa.puedePagar) {
    throw new PagaOtraPersona(linea.coincidencias as CoincidenciaAlPagar[], sinExcepcion);
  }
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

const renglonDe = ({ linea, estado, localidadId, grupoDePagoId }: LineaElegida): RenglonPorPagar => ({
  lineaId: linea.lineaId,
  descuentoId: linea.descuentoId,
  localidadId,
  grupoDePagoId,
  montoCentavos: estado.sinDisputa.monto,
  enDisputaCentavos: estado.enDisputa,
});

function separacionDe(
  elegidas: readonly LineaElegida[],
  motivo: string | null,
): Pick<PagoPreparado, 'coincidencias' | 'separacion' | 'motivoDeSeparacion'> {
  const todas = new Set(elegidas.flatMap(({ estado }) => estado.sinDisputa.porQueNo));
  const coincidencias = COINCIDENCIAS_AL_PAGAR.filter((coincidencia) => todas.has(coincidencia));
  if (coincidencias.length === 0) return { coincidencias, separacion: 'cumplida', motivoDeSeparacion: null };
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
  const renglones = elegidas.map(renglonDe);
  return {
    deEmbargo: esEmbargo(primera.linea.clase),
    beneficiarioId: primera.beneficiarioId!,
    descuentoId: primera.linea.descuentoId,
    montoCentavos: renglones.reduce((suma, { montoCentavos }) => suma + montoCentavos, 0),
    ...separacionDe(elegidas, motivo),
    renglones,
  };
}
