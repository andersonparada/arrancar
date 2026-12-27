import { createHash } from 'node:crypto';
import { DevolucionSinOrigenes, OrigenDeDevolucionInvalido } from './errores-de-saldos.js';
import type { MedioDeDevolucion } from './medios-de-devolucion.js';

/** De qué saldo a favor sale una parte: de un recibo o de una nota de crédito sin aplicar. */
export interface OrigenDeDevolucion {
  cobroId: string | null;
  abonoId: string | null;
  montoCentavos: number;
}

export interface Devolucion {
  id: string;
  clienteId: string;
  numero: number;
  anioDeNumero: number;
  fecha: string;
  montoCentavos: number;
  medio: MedioDeDevolucion;
  /** La que se escribió; la de un cheque o nota de Bancos la da su movimiento. */
  referencia: string | null;
  /** Nulo solo en las devoluciones anteriores a que se pidiera. */
  recibidoPor: string | null;
  /** Lo que se copia para la constancia; nulos en las anteriores a ella. */
  nombreDelCliente: string | null;
  registradaPorNombre: string | null;
  entregadoPor: string | null;
  /** La hizo el dueño, sin otra persona. */
  laHizoElDueno: boolean;
  /** Cuándo se marcó «Hoja firmada archivada»; nulo si falta. */
  hojaArchivadaEn: Date | null;
  /** La autorización de la segunda persona, si el dinero salió de un cobro directo. */
  autorizacionId: string | null;
  /** El cheque o la nota de Bancos; nulo en lo que no pasa por Bancos. */
  movimientoId: string | null;
  /** Nació al devolver mercadería de una venta: se anula desde esa devolución. */
  devolucionDeVentaId?: string | null;
  motivo: string;
  estado: 'vigente' | 'anulado';
  origenes: OrigenDeDevolucion[];
}

export type DevolucionNueva = Omit<Devolucion, 'estado' | 'recibidoPor' | 'registradaPorNombre' | 'hojaArchivadaEn'> & {
  recibidoPor: string;
  /** El movimiento de caja con que salió, si salió de un turno. */
  movimientoDeCajaId?: string;
};

/**
 * Hay líneas, cada una es un recibo **o** una nota (una sola vez) y su monto es mayor que cero.
 * @throws DevolucionSinOrigenes, OrigenDeDevolucionInvalido
 */
export function exigirOrigenesValidos(origenes: readonly OrigenDeDevolucion[]): void {
  if (origenes.length === 0) throw new DevolucionSinOrigenes();
  const vistos = new Set<string>();
  origenes.forEach(({ cobroId, abonoId, montoCentavos }, indice) => {
    const clave = cobroId ?? abonoId ?? '';
    const unSoloOrigen = (cobroId === null) !== (abonoId === null);
    if (!unSoloOrigen || montoCentavos <= 0 || vistos.has(clave)) throw new OrigenDeDevolucionInvalido(indice);
    vistos.add(clave);
  });
}

export const ACCION_DE_DEVOLVER_DIRECTO = 'devolver_saldo_directo';
export const ACCION_DE_ANULAR_DIRECTO = 'anular_cobro_directo';

const sha256 = (texto: string): string => createHash('sha256').update(texto).digest('hex');

/** Todo lo que se paga: lo que se autoriza tiene que ser lo que sale. */
export interface OperacionDeDevolucion {
  clienteId: string;
  fecha: string;
  medio: MedioDeDevolucion;
  origenes: readonly OrigenDeDevolucion[];
  /** El nombre que de verdad se imprime; nulo si no sale por Bancos. */
  beneficiario?: string | null;
  cuentaBancariaId?: string | null;
  chequeraId?: string | null;
  noNegociable?: boolean | null;
  recibidoPor?: string | null;
  referencia?: string | null;
  motivo?: string | null;
  /** Si al autorizar solo servía quien aprueba en Bancos; cambia la huella si la exigencia cambia. */
  soloAprobador?: boolean;
}

type Opcional = keyof typeof SIN_DATOS_DE_PAGO;

/** Los datos que pueden faltar, en el orden en que se firman. */
const SIN_DATOS_DE_PAGO = {
  beneficiario: null,
  cuentaBancariaId: null,
  chequeraId: null,
  noNegociable: null,
  recibidoPor: null,
  referencia: null,
  motivo: null,
  soloAprobador: false,
};

/**
 * La huella que liga la autorización a la devolución: un objeto con versión y nombres fijos (nunca textos unidos con un
 * separador), con los orígenes ordenados. La calcula siempre el servidor.
 */
export function hashDeDevolucion(operacion: OperacionDeDevolucion): string {
  const origenes = operacion.origenes
    .map(({ cobroId, abonoId, montoCentavos }) => [cobroId ?? abonoId, montoCentavos] as const)
    .sort(([a], [b]) => String(a).localeCompare(String(b)));
  const { clienteId, fecha, medio } = operacion;
  // `??` sobre los ausentes: omitir un dato y mandarlo nulo firman lo mismo.
  const datos = { ...SIN_DATOS_DE_PAGO, ...operacion, origenes: undefined, clienteId: undefined };
  return sha256(
    JSON.stringify({
      ...{ version: 2, operacion: 'devolucion', clienteId, fecha, medio, origenes },
      ...Object.fromEntries(Object.keys(SIN_DATOS_DE_PAGO).map((nombre) => [nombre, datos[nombre as Opcional]])),
    }),
  );
}

export const ACCION_DE_DEVOLVER_CON_APROBACION = 'devolver_con_aprobacion';

/** El sha-256 de la autorización para anular un cobro directo. */
export const hashDeAnulacionDeCobro = (cobroId: string): string =>
  sha256([ACCION_DE_ANULAR_DIRECTO, cobroId].join('|'));
