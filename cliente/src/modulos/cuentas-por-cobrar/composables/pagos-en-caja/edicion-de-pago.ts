import { textoONulo } from '@/modulos/core/utilidades/edicion';
import { aCentavos, centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { anticipoDe, type CamposDelAnticipo } from '../cobros/edicion-de-cobro';
import type {
  CargoPendiente,
  ClaseDeRecibo,
  MedioParaCobrar,
  SolicitudDePago,
} from '../../servicios/pagos-en-caja.api';

/** Lo que el cajero escribe al recibir un pago. Los montos son texto: el servidor valida. */
export interface EdicionDePago extends CamposDelAnticipo {
  turnoId: string | null;
  clienteId: string | null;
  medioId: string | null;
  /** Vacío significa «lo mismo que se abona». */
  monto: string;
  referencia: string;
  bancoDelCheque: string;
  /** Lo que se abona a cada cargo (por id); solo están los marcados. */
  aplicado: Record<string, string>;
  claseDelSaldo: ClaseDeRecibo | null;
}

export function edicionInicialDePago(turnoId: string | null = null, medioId: string | null = null): EdicionDePago {
  return {
    turnoId,
    clienteId: null,
    medioId,
    monto: '',
    referencia: '',
    bancoDelCheque: '',
    aplicado: {},
    claseDelSaldo: null,
    naturaleza: null,
    referenciaDeContrato: '',
    fechaPactada: '',
    autorizacionDelRecibo: '',
    serieDelRecibo: '',
    numeroDelRecibo: '',
  };
}

const centavosDe = (texto: string): number => aCentavos(texto) ?? 0;

export const claseDeReciboDe = (cargo: Pick<CargoPendiente, 'clase'>): ClaseDeRecibo =>
  cargo.clase === 'formal' ? 'cobro' : 'pago_de_control';

export const cargosAbonados = (edicion: EdicionDePago, cargos: CargoPendiente[]): CargoPendiente[] =>
  cargos.filter(({ id }) => centavosDe(edicion.aplicado[id] ?? '') > 0);

export interface ResumenDelPago {
  recibidoCentavos: number;
  abonadoCentavos: number;
  sobranteCentavos: number;
  abonados: number;
  /** Las clases de recibo que se abonan: con dos, salen dos recibos. */
  clases: ClaseDeRecibo[];
  esAnticipo: boolean;
  /** Sobra dinero y no se puede deducir en qué recibo queda. */
  pideClaseDelSaldo: boolean;
  /** Cuántos recibos saldrán del pago. */
  recibos: number;
}

export function resumenDelPago(edicion: EdicionDePago, cargos: CargoPendiente[]): ResumenDelPago {
  const abonados = cargosAbonados(edicion, cargos);
  const abonadoCentavos = abonados.reduce((total, { id }) => total + centavosDe(edicion.aplicado[id]!), 0);
  const recibidoCentavos = edicion.monto.trim() === '' ? abonadoCentavos : centavosDe(edicion.monto);
  const sobranteCentavos = Math.max(recibidoCentavos - abonadoCentavos, 0);
  const clases = [...new Set(abonados.map(claseDeReciboDe))];
  const pideClaseDelSaldo = sobranteCentavos > 0 && clases.length !== 1;
  const conSobrante = pideClaseDelSaldo && edicion.claseDelSaldo ? [...clases, edicion.claseDelSaldo] : clases;
  return {
    recibidoCentavos,
    abonadoCentavos,
    sobranteCentavos,
    abonados: abonados.length,
    clases,
    esAnticipo: recibidoCentavos > 0 && abonados.length === 0,
    pideClaseDelSaldo,
    recibos: Math.max(new Set(conSobrante).size, 1),
  };
}

type Errores = Record<string, string>;

/** El efectivo solo lleva referencia si la empresa la pide en ese medio; los demás medios siempre la ofrecen. */
export const llevaReferencia = (medio: MedioParaCobrar): boolean => medio.medio !== 'efectivo' || medio.pideReferencia;

export function etiquetaDeLaReferencia(medio: MedioParaCobrar): string {
  if (medio.medio === 'efectivo') return 'Número de referencia';
  return medio.medio === 'cheque' ? 'Número del cheque' : 'Número de boleta o referencia';
}

function erroresDeLosCargos(edicion: EdicionDePago, cargos: CargoPendiente[]): Errores {
  const errores: Errores = {};
  for (const { id, saldo } of cargos) {
    const escrito = edicion.aplicado[id];
    if (!escrito) continue;
    const centavos = aCentavos(escrito);
    if (centavos === null || centavos < 0) errores[`cargo-${id}`] = 'Escriba un monto con hasta dos decimales.';
    else if (centavos > centavosDe(saldo))
      errores[`cargo-${id}`] = 'No puede abonar más de lo que debe: baje el monto.';
  }
  return errores;
}

function erroresDelMonto({ recibidoCentavos, abonadoCentavos }: ResumenDelPago): Errores {
  if (recibidoCentavos <= 0) return { monto: 'Escriba cuánto recibió o marque lo que está pagando.' };
  if (abonadoCentavos <= recibidoCentavos) return {};
  return { monto: 'Lo que abona pasa de lo recibido: suba el monto recibido o baje los abonos.' };
}

function erroresDelMedio(edicion: EdicionDePago, medio: MedioParaCobrar | null): Errores {
  if (!medio) return { medioId: 'Elija con qué le pagaron.' };
  const errores: Errores = {};
  const esCheque = medio.medio === 'cheque';
  if ((medio.pideReferencia || esCheque) && !edicion.referencia.trim()) {
    errores.referencia =
      medio.medio === 'efectivo' ? 'Escriba el número de referencia.' : 'Escriba el número del cheque o de la boleta.';
  }
  if (esCheque && !edicion.bancoDelCheque.trim()) errores.bancoDelCheque = 'Escriba el banco del cheque.';
  return errores;
}

/** Lo que falta de los datos de un anticipo. */
export function erroresDelAnticipo(edicion: CamposDelAnticipo): Errores {
  if (!edicion.naturaleza) return { naturaleza: 'Diga si el anticipo es por un bien o por un servicio.' };
  if (edicion.naturaleza !== 'servicio') return {};
  const errores: Errores = {};
  if (!edicion.fechaPactada) errores.fechaPactada = 'Escriba cuándo se prestará el servicio.';
  const delRecibo = [edicion.autorizacionDelRecibo, edicion.serieDelRecibo, edicion.numeroDelRecibo];
  const escritos = delRecibo.filter((texto) => texto.trim() !== '').length;
  if (escritos > 0 && escritos < delRecibo.length) {
    errores.recibo = 'Del recibo de anticipo escriba la autorización, la serie y el número, o deje los tres vacíos.';
  }
  return errores;
}

/** Lo que se puede corregir antes de enviar; el servidor tiene la última palabra. */
export function erroresDelPago(
  edicion: EdicionDePago,
  cargos: CargoPendiente[],
  medio: MedioParaCobrar | null,
): Errores {
  const resumen = resumenDelPago(edicion, cargos);
  return {
    ...(edicion.turnoId ? {} : { turnoId: 'Elija la caja donde entra el dinero.' }),
    ...erroresDelMonto(resumen),
    ...erroresDelMedio(edicion, medio),
    ...erroresDeLosCargos(edicion, cargos),
    ...(resumen.esAnticipo ? erroresDelAnticipo(edicion) : {}),
    ...(resumen.pideClaseDelSaldo && !edicion.claseDelSaldo
      ? { claseDelSaldoAFavor: 'Diga de qué clase es el dinero que sobra.' }
      : {}),
  };
}

/** La referencia y el banco del cheque, si los hay. */
function respaldoDelDinero(edicion: EdicionDePago, medio: MedioParaCobrar) {
  const referencia = llevaReferencia(medio) ? textoONulo(edicion.referencia) : null;
  const banco = medio.medio === 'cheque' ? textoONulo(edicion.bancoDelCheque) : null;
  return { ...(referencia ? { referencia } : {}), ...(banco ? { bancoDelCheque: banco } : {}) };
}

/** Lo que solo va cuando sobra dinero o no se abona nada. */
function loDelSobrante(edicion: EdicionDePago, resumen: ResumenDelPago) {
  const clase = resumen.pideClaseDelSaldo ? edicion.claseDelSaldo : null;
  const anticipo = resumen.esAnticipo ? anticipoDe(edicion) : undefined;
  return { ...(clase ? { claseDelSaldoAFavor: clase } : {}), ...(anticipo ? { anticipo } : {}) };
}

/** Lo que se manda al servidor: nada de lo vacío ni de lo que no corresponde. */
export function solicitudDePago(
  edicion: EdicionDePago,
  cargos: CargoPendiente[],
  medio: MedioParaCobrar,
): SolicitudDePago {
  const resumen = resumenDelPago(edicion, cargos);
  return {
    turnoId: edicion.turnoId ?? '',
    clienteId: edicion.clienteId ?? '',
    medioId: medio.id,
    monto: edicion.monto.trim() || centavosATexto(resumen.recibidoCentavos),
    aplicaciones: cargosAbonados(edicion, cargos).map(({ id }) => ({
      cargoId: id,
      monto: edicion.aplicado[id]!.trim(),
    })),
    ...respaldoDelDinero(edicion, medio),
    ...loDelSobrante(edicion, resumen),
  };
}
