import {
  DevolucionEnEfectivoRequiereTurno,
  MedioDeDevolucionInvalido,
  QuienRecibeObligatorio,
} from './errores-de-saldos.js';

export const MEDIOS_DE_DEVOLUCION = ['efectivo', 'cheque', 'nota_de_debito', 'transferencia', 'tarjeta'] as const;
export type MedioDeDevolucion = (typeof MEDIOS_DE_DEVOLUCION)[number];

const CON_BANCOS: readonly MedioDeDevolucion[] = ['cheque', 'nota_de_debito'];
const SIN_BANCOS: readonly MedioDeDevolucion[] = ['cheque', 'transferencia', 'tarjeta'];

/** Lo que decide qué medios admite una devolución. */
export interface SituacionDeDevolucion {
  bancosActivo: boolean;
  cajaEncendida: boolean;
  /** Todos los orígenes son recibos directos en efectivo, vigentes y sin depositar. */
  soloEfectivoPorDepositar: boolean;
}

/** Cómo se entrega el dinero y con qué datos. */
export interface DatosDelPago {
  medio?: MedioDeDevolucion | undefined;
  cuentaBancariaId?: string | undefined;
  chequeraId?: string | undefined;
  referencia?: string | undefined;
  /** Del cheque; sí por omisión. */
  noNegociable?: boolean | undefined;
  /** A nombre de quién sale el cheque o la nota; el cliente si falta. */
  beneficiario?: string | undefined;
}

/** El cheque y la nota de una empresa con Bancos crean un movimiento; lo demás solo queda registrado. */
export const creaMovimiento = (medio: MedioDeDevolucion, bancosActivo: boolean): boolean =>
  bancosActivo && CON_BANCOS.includes(medio);

function exigirEfectivo({ soloEfectivoPorDepositar, cajaEncendida, bancosActivo }: SituacionDeDevolucion): void {
  if (soloEfectivoPorDepositar) return;
  if (cajaEncendida) throw new DevolucionEnEfectivoRequiereTurno();
  if (bancosActivo) {
    throw new MedioDeDevolucionInvalido(
      'Con Bancos, el efectivo solo se devuelve de recibos directos en efectivo sin depositar. ' +
        'Lo demás va en otra devolución, con cheque o nota de débito.',
    );
  }
}

/**
 * Qué medios admite la situación (§24.8-M.2 y §24.10-L2): con Bancos, cheque o nota de débito (y efectivo si todo sale
 * de recibos directos en efectivo por depositar); sin Bancos, efectivo, cheque, transferencia o tarjeta. Con la caja
 * encendida, el efectivo que saldría de ella necesita un turno, que todavía no se admite.
 * @throws MedioDeDevolucionInvalido, DevolucionEnEfectivoRequiereTurno
 */
export function exigirMedioDisponible(
  medio: MedioDeDevolucion | undefined,
  situacion: SituacionDeDevolucion,
): MedioDeDevolucion {
  if (medio === undefined) throw new MedioDeDevolucionInvalido('Elija cómo se devuelve el dinero.');
  if (medio === 'efectivo') {
    exigirEfectivo(situacion);
  } else if (!(situacion.bancosActivo ? CON_BANCOS : SIN_BANCOS).includes(medio)) {
    throw new MedioDeDevolucionInvalido(
      situacion.bancosActivo
        ? 'Con Bancos, lo que no es efectivo se devuelve con cheque o nota de débito.'
        : 'Sin el módulo Bancos no hay notas de débito: elija otro medio.',
    );
  }
  return medio;
}

type DatoDelPago = Exclude<keyof DatosDelPago, 'medio'>;

const DATOS: readonly DatoDelPago[] = ['cuentaBancariaId', 'chequeraId', 'referencia', 'noNegociable', 'beneficiario'];

const CON_MOVIMIENTO: Record<'cheque' | 'nota_de_debito', readonly DatoDelPago[]> = {
  cheque: ['chequeraId', 'noNegociable', 'beneficiario'],
  nota_de_debito: ['cuentaBancariaId', 'referencia', 'beneficiario'],
};

const FALTANTES: Partial<Record<DatoDelPago, string>> = {
  chequeraId: 'Elija la chequera.',
  cuentaBancariaId: 'Elija la cuenta bancaria.',
  referencia: 'Escriba la referencia: sin movimiento de Bancos es obligatoria.',
};

/** El dato sin el cual no se puede registrar ese medio, si hay alguno. */
function obligatorioDe(medio: MedioDeDevolucion, conMovimiento: boolean): DatoDelPago | null {
  if (conMovimiento) return medio === 'cheque' ? 'chequeraId' : 'cuentaBancariaId';
  return medio === 'efectivo' ? null : 'referencia';
}

/**
 * Ningún dato se descarta sin aviso: lo que el medio no usa se rechaza y lo que necesita se exige.
 * @throws MedioDeDevolucionInvalido
 */
export function exigirDatosDelMedio(pago: DatosDelPago & { medio: MedioDeDevolucion }, bancosActivo: boolean): void {
  const conMovimiento = creaMovimiento(pago.medio, bancosActivo);
  const admite = conMovimiento ? CON_MOVIMIENTO[pago.medio as 'cheque' | 'nota_de_debito'] : ['referencia'];
  const sobra = DATOS.find((dato) => pago[dato] !== undefined && !admite.includes(dato));
  if (sobra) throw new MedioDeDevolucionInvalido('Ese dato no corresponde a la forma de devolver elegida.', sobra);
  const falta = obligatorioDe(pago.medio, conMovimiento);
  if (falta && !pago[falta]) throw new MedioDeDevolucionInvalido(FALTANTES[falta]!, falta);
}

/** Quién recibió el dinero; toda devolución nueva lo dice. @throws QuienRecibeObligatorio */
export function exigirQuienRecibe(recibidoPor: string | undefined): string {
  const nombre = recibidoPor?.trim();
  if (!nombre) throw new QuienRecibeObligatorio();
  return nombre;
}
