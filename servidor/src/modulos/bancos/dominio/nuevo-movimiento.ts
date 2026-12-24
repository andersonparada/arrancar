import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { aCentavos } from './centavos.js';
import { copiarConversion, enQuetzales, type ConversionDeMovimiento } from './conversion-de-movimiento.js';
import { MontoInvalido, MotivoDeAnulacionInvalido } from './errores.js';
import { AbonoEnCuentaSoloEnCheque } from './errores-de-impresion.js';
import { exigirConstanciaEnMonedaExtranjera, type DatosDeIntereses } from './intereses.js';
import type { OrigenDeMovimiento } from './origen-de-movimiento.js';
import type { ParteDeApertura } from './partes-de-apertura.js';
import type { DatosDeMovimiento, PropiedadesDeMovimiento } from './propiedades-de-movimiento.js';
import { TerceroNoAsignable } from './errores-de-tercero.js';

/** Lo que cambia al convertir el saldo global de antes en el saldo del estado de cuenta. */
export type DatosDelSaldoDelBanco = Pick<DatosDeMovimiento, 'tipo' | 'fecha' | 'monto'>;

/** Los vínculos que no llegan del usuario: los pone quien arma el movimiento. */
export interface VinculosDeUnMovimiento {
  transferenciaId?: string | null;
  revierteAId?: string | null;
  origen?: OrigenDeMovimiento;
  /** La parte de la apertura que es y la cabecera de la que cuelga (solo los saldos iniciales). */
  apertura?: { parte: ParteDeApertura; saldoInicialId: string };
  /** Solo un cheque puede llevarla (la casilla «Para abono en cuenta» de quien lo emite); por omisión, no. */
  paraAbonoEnCuenta?: boolean;
  /** La moneda de la cuenta, el tipo y el equivalente en quetzales; sin ella el movimiento es en quetzales. */
  conversion?: ConversionDeMovimiento;
}

/** @throws AbonoEnCuentaSoloEnCheque si pide «para abono en cuenta» sin ser un cheque. */
export function exigirAbonoEnCuentaSoloEnCheque(tipo: DatosDeMovimiento['tipo'], paraAbonoEnCuenta: boolean): boolean {
  if (paraAbonoEnCuenta && tipo !== 'cheque') throw new AbonoEnCuentaSoloEnCheque();
  return paraAbonoEnCuenta;
}

/** @throws TerceroNoAsignable si lleva tercero y no es un movimiento suelto (transferencia o carga inicial). */
function exigirTerceroSoloEnSuelto({
  terceroId,
  saldoInicial,
  transferenciaId,
  parteDeApertura,
}: Pick<PropiedadesDeMovimiento, 'terceroId' | 'saldoInicial' | 'transferenciaId' | 'parteDeApertura'>): void {
  if (terceroId === null) return;
  if (saldoInicial || transferenciaId !== null || parteDeApertura !== null) throw new TerceroNoAsignable();
}

/** @throws TerceroNoAsignable si lo trae una transferencia o la carga inicial. */
function terceroDeUnoNuevo(
  { terceroId = null, saldoInicial }: DatosDeMovimiento,
  { transferenciaId = null, apertura }: VinculosDeUnMovimiento,
): string | null {
  const parteDeApertura = apertura?.parte ?? null;
  exigirTerceroSoloEnSuelto({ terceroId, saldoInicial, transferenciaId, parteDeApertura });
  return terceroId;
}

/** @throws MontoInvalido si el monto no es mayor que cero. */
export function datosValidos(
  datos: DatosDeMovimiento,
): DatosDeMovimiento & Required<DatosDeIntereses> & { terceroId: string | null } {
  if (aCentavos(datos.monto) <= 0) throw new MontoInvalido();
  return {
    ...datos,
    terceroId: datos.terceroId ?? null,
    interesBruto: datos.interesBruto ?? null,
    isrRetenido: datos.isrRetenido ?? null,
    isrConstanciaEnQuetzales: datos.isrConstanciaEnQuetzales ?? null,
  };
}

/**
 * Los datos corregidos sobre las propiedades: la cuenta y `saldoInicial` no cambian. Corregir el monto o la fecha vuelve a
 * calcular la moneda: `conversion` es la nueva (sin ella, el movimiento es en quetzales). @throws MontoInvalido
 */
export function corregirDatos(
  propiedades: PropiedadesDeMovimiento,
  datos: DatosDeMovimiento,
  conversion?: ConversionDeMovimiento,
): PropiedadesDeMovimiento {
  const { cuentaBancariaId, saldoInicial } = propiedades;
  const terceroId = datos.terceroId === undefined ? propiedades.terceroId : datos.terceroId;
  const validos = datosValidos({ ...datos, cuentaBancariaId, saldoInicial, terceroId });
  exigirTerceroSoloEnSuelto({ ...propiedades, terceroId: validos.terceroId });
  exigirConstanciaEnMonedaExtranjera(validos, (conversion ?? enQuetzales(validos.monto)).moneda);
  return { ...propiedades, ...validos, ...(conversion ?? enQuetzales(validos.monto)) };
}

const MAXIMO_DEL_MOTIVO = 500;

/**
 * El motivo de una anulación, reversión o baja: entre 1 y 500 caracteres, sin espacios a los lados.
 * @throws MotivoDeAnulacionInvalido
 */
export function motivoValido(motivo: string): string {
  const limpio = motivo.trim();
  if (!limpio || limpio.length > MAXIMO_DEL_MOTIVO) throw new MotivoDeAnulacionInvalido();
  return limpio;
}

const origenDe = ({ origen }: VinculosDeUnMovimiento) =>
  origen
    ? {
        moduloDeOrigen: origen.modulo,
        documentoDeOrigenId: origen.documentoId,
        esRetiroDeEfectivo: origen.esRetiroDeEfectivo ?? false,
      }
    : { moduloDeOrigen: null, documentoDeOrigenId: null, esRetiroDeEfectivo: false };

const aperturaDe = ({ apertura }: VinculosDeUnMovimiento) =>
  apertura
    ? { parteDeApertura: apertura.parte, saldoInicialId: apertura.saldoInicialId }
    : { parteDeApertura: null, saldoInicialId: null };

/** Los datos validados, con el ISR de la constancia revisado contra la moneda de la cuenta (U-8). */
function datosConConstanciaValida(datos: DatosDeMovimiento, moneda: string) {
  const validos = datosValidos(datos);
  exigirConstanciaEnMonedaExtranjera(validos, moneda);
  return validos;
}

/** Las propiedades de un movimiento recién creado: vigente, sin número, sin reversión y con los vínculos que se le den. */
export function propiedadesDeUnMovimientoNuevo(
  empresaId: Identificador<'Empresa'>,
  datos: DatosDeMovimiento,
  vinculos: VinculosDeUnMovimiento,
): PropiedadesDeMovimiento {
  const conversion = vinculos.conversion ?? enQuetzales(datos.monto);
  return {
    ...datosConConstanciaValida(datos, conversion.moneda),
    terceroId: terceroDeUnoNuevo(datos, vinculos),
    empresaId,
    id: Identificador.nuevo(),
    anuladoEn: null,
    motivoDeAnulacion: null,
    transferenciaId: vinculos.transferenciaId ?? null,
    revertidoEn: null,
    motivoDeReversion: null,
    revierteAId: vinculos.revierteAId ?? null,
    numero: null,
    anioDeNumero: 0,
    ...copiarConversion(conversion),
    ...origenDe(vinculos),
    ...aperturaDe(vinculos),
    paraAbonoEnCuenta: exigirAbonoEnCuentaSoloEnCheque(datos.tipo, vinculos.paraAbonoEnCuenta ?? false),
  };
}

/** Lo que el usuario puede escribir de un movimiento, tal como está hoy. */
export function datosDeLasPropiedades(propiedades: PropiedadesDeMovimiento): DatosDeMovimiento {
  const { cuentaBancariaId, tipo, fecha, monto, saldoInicial, referencia, beneficiario, observaciones } = propiedades;
  const { conceptoId, terceroId, interesBruto, isrRetenido, isrConstanciaEnQuetzales } = propiedades;
  return {
    cuentaBancariaId,
    tipo,
    fecha,
    monto,
    saldoInicial,
    referencia,
    beneficiario,
    observaciones,
    conceptoId,
    terceroId,
    interesBruto,
    isrRetenido,
    isrConstanciaEnQuetzales,
  };
}
