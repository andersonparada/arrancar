import { esDeControl } from './clase-del-cargo.js';
import type { Cobro } from './cobros/cobro.js';
import { etiquetaDe, fechaDeEfecto, porqueNoAntes, type DocumentoPorCobrar } from './documento-por-cobrar.js';
import {
  AplicacionMayorQueElSaldo,
  CargoNoDisponible,
  ClasesDistintasSinCruce,
  FechaDeAplicacionInvalida,
} from './errores-de-aplicaciones.js';
import {
  AnticipoReservado,
  CobroSinSaldoAFavor,
  CruceInnecesario,
  SaldoAFavorInsuficiente,
} from './errores-de-saldos.js';
import type { AplicacionACargo } from './reparto-de-abono.js';

/** Un recibo con lo que le queda a favor del cliente y lo que las reglas de saldo necesitan saber de él. */
export interface CobroConSaldo extends Pick<
  Cobro,
  | 'id'
  | 'clienteId'
  | 'numeroImpreso'
  | 'forma'
  | 'medio'
  | 'estado'
  | 'fecha'
  | 'montoCentavos'
  | 'movimientoId'
  | 'depositoDeEfectivoId'
> {
  /** Cobrado menos lo aplicado y lo devuelto; 0 si no está vigente. */
  libreCentavos: number;
  /** Es un recibo de pago de una venta de control (no paga documentos fiscales sin un cruce). */
  esDeControl: boolean;
  /** El recibo es parte de un pago de dos clases (se anula por grupo). */
  enGrupo: boolean;
  creadoPor: string | null;
  /** En el recibo de una compensación, su número. */
  referencia?: string | null;
  /** La venta de la que nació el recibo, si nació de una. */
  ventaId?: string | null;
  /** El número del pedido sin entregar que reserva este anticipo; nulo si está libre. */
  reservadoPara?: string | null;
}

/** Un recibo directo en efectivo, vigente y sin depositar: su efectivo está guardado, fuera de la caja y del banco. */
export const esEfectivoPorDepositar = (cobro: CobroConSaldo): boolean =>
  cobro.forma === 'directo' &&
  cobro.medio === 'efectivo' &&
  cobro.estado === 'vigente' &&
  cobro.depositoDeEfectivoId === null;

/** Sus recibos no dejan nada a favor: no entró dinero. */
const FORMAS_SIN_DINERO_QUE_USAR: readonly string[] = ['cuenta_de_apertura', 'compensacion'];

/**
 * El recibo tiene algo a favor que usar. @throws CobroSinSaldoAFavor si no está vigente, es de la cuenta de apertura o de una
 * compensación (no entró dinero) o no le queda nada libre.
 */
export function exigirCobroConSaldo(cobro: CobroConSaldo): void {
  if (cobro.reservadoPara) throw new AnticipoReservado(cobro.reservadoPara);
  const sinDinero = cobro.estado !== 'vigente' || FORMAS_SIN_DINERO_QUE_USAR.includes(cobro.forma);
  if (sinDinero || cobro.libreCentavos <= 0) {
    throw new CobroSinSaldoAFavor(cobro.numeroImpreso);
  }
}

/** @throws CargoNoDisponible si no es un cargo vigente de ese cliente. */
export function exigirCargoDelSaldo(clienteId: string, documento: DocumentoPorCobrar, indice: number): void {
  const disponible = documento.clase === 'cargo' && documento.estado === 'vigente' && documento.clienteId === clienteId;
  if (!disponible) throw new CargoNoDisponible(etiquetaDe(documento), indice);
}

/** Aplicar sin cruce exige la misma clase (§24.8-I). @throws ClasesDistintasSinCruce */
export function exigirMismaClase(cobro: CobroConSaldo, cargo: DocumentoPorCobrar, indice: number): void {
  if (cobro.esDeControl !== esDeControl(cargo)) throw new ClasesDistintasSinCruce(etiquetaDe(cargo), indice);
}

/** El cruce solo existe entre clases distintas. @throws CruceInnecesario */
export function exigirClasesDistintas(cobro: CobroConSaldo, cargo: DocumentoPorCobrar): void {
  if (cobro.esDeControl === esDeControl(cargo)) throw new CruceInnecesario();
}

export interface CargoConDeuda {
  documento: DocumentoPorCobrar;
  saldoCentavos: number;
}

/**
 * Cada monto cabe en lo que debe su cargo y la suma cabe en lo que queda a favor en el recibo.
 * @throws AplicacionMayorQueElSaldo, SaldoAFavorInsuficiente
 */
export function exigirQueCabeElSaldoAFavor(
  cobro: CobroConSaldo,
  cargos: ReadonlyMap<string, CargoConDeuda>,
  lineas: readonly AplicacionACargo[],
): void {
  lineas.forEach(({ cargoId, montoCentavos }, indice) => {
    const cargo = cargos.get(cargoId)!;
    if (montoCentavos > cargo.saldoCentavos) {
      throw new AplicacionMayorQueElSaldo(etiquetaDe(cargo.documento), cargo.saldoCentavos, indice);
    }
  });
  const suma = lineas.reduce((total, { montoCentavos }) => total + montoCentavos, 0);
  if (suma > cobro.libreCentavos) {
    throw new SaldoAFavorInsuficiente(`el recibo ${cobro.numeroImpreso ?? ''}`.trim(), cobro.libreCentavos);
  }
}

/**
 * La fecha que el usuario pone a mano no es futura ni anterior a ninguno de los hechos que toca ni al día en que sus
 * documentos entraron a la cartera. @throws FechaDeAplicacionInvalida
 */
export function exigirFechaDeSaldo(
  fecha: string,
  hoy: string,
  { hechos = [], documentos = [] }: { hechos?: readonly string[]; documentos?: readonly DocumentoPorCobrar[] },
): void {
  const delHecho = hechos.reduce((mayor, otra) => (otra > mayor ? otra : mayor), '0000-01-01');
  const minima = fechaDeEfecto(delHecho, ...documentos);
  if (fecha > hoy || fecha < minima) throw new FechaDeAplicacionInvalida(minima, porqueNoAntes(minima, documentos));
}
