import { repartirMonto } from './costeo/reparto.js';
import { DocumentoInvalido } from './errores-de-kardex.js';
import { RebajaMayorQueLoRepartido } from './errores-de-notas.js';
import {
  SIN_DESTINO,
  textoOpcional,
  type LineaRebajada,
  type PlanDeDocumento,
  type RenglonDePlan,
} from './plan-de-documento.js';

/** Lo que una entrada recibió de una línea de flete (u otro costo adicional) y lo que las notas ya le rebajaron. */
export interface EntradaDelFlete {
  movimientoId: string;
  articuloId: string;
  /** Fecha de la entrada: la rebaja no puede ser anterior. */
  fecha: string;
  repartidoCentavos: bigint;
  rebajadoCentavos: bigint;
}

export interface RebajaDeFleteEscrita {
  fecha: string;
  documentoDeCompraId: string;
  /** La línea de la nota de crédito. */
  lineaDeCompraId: string;
  flete: LineaRebajada;
  montoCentavos: bigint;
  observaciones: string | null;
  entradas: readonly EntradaDelFlete[];
}

const netoDe = (entrada: EntradaDelFlete): bigint => entrada.repartidoCentavos - entrada.rebajadoCentavos;

/** Lo repartido del flete que todavía se puede rebajar. */
export const netoDelFlete = (entradas: readonly EntradaDelFlete[]): bigint =>
  entradas.reduce((suma, entrada) => suma + netoDe(entrada), 0n);

/**
 * Cuánto se propone rebajar de un flete: la parte de la nota que corresponde a lo ya repartido (`nota × repartido ÷
 * total`), sin pasar de lo que queda por rebajar. El resto de la nota se compensa con lo que falta repartir.
 */
export function propuestaDeRebajaDeFlete(datos: {
  notaCentavos: bigint;
  repartidoCentavos: bigint;
  totalCentavos: bigint;
  netoCentavos: bigint;
}): bigint {
  const { notaCentavos, repartidoCentavos, totalCentavos, netoCentavos } = datos;
  if (totalCentavos <= 0n) return 0n;
  const parte = (notaCentavos * repartidoCentavos * 2n + totalCentavos) / (totalCentavos * 2n);
  return [parte, netoCentavos, notaCentavos].reduce((menor, valor) => (valor < menor ? valor : menor));
}

function exigirRebajable({ montoCentavos, entradas, fecha }: RebajaDeFleteEscrita): void {
  if (montoCentavos <= 0n) throw new DocumentoInvalido('El monto de la rebaja debe ser mayor que cero.');
  if (montoCentavos > netoDelFlete(entradas)) throw new RebajaMayorQueLoRepartido(netoDelFlete(entradas));
  if (entradas.some((entrada) => entrada.fecha > fecha))
    throw new DocumentoInvalido('La fecha de la rebaja no puede ser anterior a la de las entradas que rebaja.');
}

function renglon(entrada: EntradaDelFlete, parte: bigint, rebaja: RebajaDeFleteEscrita): RenglonDePlan {
  return {
    articuloId: entrada.articuloId,
    loteId: null,
    cantidad: 0n,
    cantidadEscrita: null,
    unidadEscritaId: null,
    costoTotal: 0n,
    lineaDeCompraId: rebaja.lineaDeCompraId,
    movimientoDeOrigenId: entrada.movimientoId,
    reparto: { base: 'manual', parte, lineaRebajada: rebaja.flete },
  };
}

/**
 * La nota de un flete (INV-5e): se reparte entre las mismas entradas que lo recibieron, en proporción a su parte neta,
 * sin elegir base.
 * @throws DocumentoInvalido si el monto no es positivo o la fecha es anterior a alguna entrada.
 * @throws RebajaMayorQueLoRepartido si pasa de lo repartido menos las rebajas anteriores.
 */
export function planDeRebajaDeFlete(rebaja: RebajaDeFleteEscrita): PlanDeDocumento {
  exigirRebajable(rebaja);
  const conNeto = rebaja.entradas.filter((entrada) => netoDe(entrada) > 0n);
  const bases = conNeto.map((entrada) => ({ entradaId: entrada.movimientoId, base: netoDe(entrada) }));
  const partes = repartirMonto(-rebaja.montoCentavos, bases);
  return {
    ...SIN_DESTINO,
    clase: 'rebaja_de_costo',
    fecha: rebaja.fecha,
    bodegaId: null,
    documentoDeCompraId: rebaja.documentoDeCompraId,
    observaciones: textoOpcional(rebaja.observaciones, 'Observaciones', 500),
    renglones: conNeto
      .filter((entrada) => partes.get(entrada.movimientoId) !== 0n)
      .map((entrada) => renglon(entrada, partes.get(entrada.movimientoId)!, rebaja)),
    avisos: [],
  };
}
