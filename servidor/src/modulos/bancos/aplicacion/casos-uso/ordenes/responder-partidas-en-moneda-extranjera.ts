import type { PartidaEnMonedaExtranjera } from '../../../../core/contratos/multimoneda.contratos.js';
import type {
  ConsultasDeMonedaExtranjera,
  ConversionDelRango,
  HechosDeCuentaExtranjera,
  RangoDeLaPregunta,
} from '../../puertos/consultas-de-moneda-extranjera.js';

const RUTA_DE_CUENTAS = '/bancos/cuentas-bancarias';
const RUTA_DE_TRANSFERENCIAS = '/bancos/transferencias';

/** Una cuenta sin saldo ni movimientos en el rango no tiene nada que revaluar. */
const tieneActividad = (cuenta: HechosDeCuentaExtranjera): boolean =>
  cuenta.fechaDelPrimerMovimiento !== null &&
  (cuenta.saldoAlInicioCentavos !== 0 || cuenta.saldoAlFinalCentavos !== 0 || cuenta.movimientosDelRango > 0);

/** Cuenta bancaria extranjera: un fondo (§8.2) con su saldo y los equivalentes de lo que se movió. */
function partidaDeCuenta(cuenta: HechosDeCuentaExtranjera): PartidaEnMonedaExtranjera {
  return {
    modulo: 'bancos',
    recurso: 'bancos.cuentas-bancarias',
    registroId: cuenta.cuentaBancariaId,
    descripcion: `Cuenta ${cuenta.nombre}`,
    ruta: `${RUTA_DE_CUENTAS}/${cuenta.cuentaBancariaId}`,
    moneda: cuenta.moneda,
    monetaria: true,
    naturaleza: 'cuenta_bancaria',
    sentido: 'activo',
    forma: 'fondo',
    fechaDeOrigen: cuenta.fechaDelPrimerMovimiento as string,
    valorOriginalEnQuetzalesCentavos: cuenta.valorEnQuetzalesCentavos,
    montoOriginalCentavos: cuenta.saldoAlFinalCentavos,
    saldoAlInicioCentavos: cuenta.saldoAlInicioCentavos,
    saldoAlFinalCentavos: cuenta.saldoAlFinalCentavos,
    movimientosEnQuetzalesCentavos: cuenta.movimientosEnQuetzalesCentavos,
  };
}

/** Moneda de la conversión: la extranjera (si las dos lo son, la que salió). */
const monedaDe = ({ monedaOrigen, monedaDestino }: ConversionDelRango): string =>
  monedaOrigen !== 'GTQ' ? monedaOrigen : monedaDestino;

/** Conversión entre cuentas: un realizado puntual con el diferencial que ya guardó la transferencia. */
function partidaDeConversion(conversion: ConversionDelRango): PartidaEnMonedaExtranjera {
  const numero = conversion.numero === null ? '' : ` n.º ${conversion.numero}`;
  return {
    modulo: 'bancos',
    recurso: 'bancos.transferencias',
    registroId: conversion.transferenciaId,
    descripcion: `Transferencia${numero} de ${conversion.monedaOrigen} a ${conversion.monedaDestino}`,
    ruta: RUTA_DE_TRANSFERENCIAS,
    moneda: monedaDe(conversion),
    monetaria: true,
    naturaleza: 'conversion',
    sentido: 'activo',
    forma: 'realizado',
    fechaDeOrigen: conversion.fecha,
    valorOriginalEnQuetzalesCentavos: conversion.valorDeSalidaEnQuetzalesCentavos,
    montoOriginalCentavos: conversion.montoOrigenCentavos,
    saldoAlInicioCentavos: 0,
    saldoAlFinalCentavos: 0,
    diferencialCentavos: conversion.diferencialEnQuetzalesCentavos,
  };
}

/**
 * Responde `multimoneda.partidas_en_moneda_extranjera` con lo que Bancos ya guarda (§9.2): cada cuenta en moneda
 * extranjera como fondo y cada transferencia entre monedas distintas como realizado puntual. No calcula el diferencial.
 * Una conversión sin diferencial no se informa (no hay efecto que reportar).
 */
export class ResponderPartidasEnMonedaExtranjeraDeBancos {
  constructor(private readonly consultas: ConsultasDeMonedaExtranjera) {}

  async ejecutar(rango: RangoDeLaPregunta): Promise<{ partidas: PartidaEnMonedaExtranjera[] }> {
    const cuentas = (await this.consultas.cuentas(rango)).filter(tieneActividad);
    const conversiones = (await this.consultas.conversiones(rango)).filter(
      ({ diferencialEnQuetzalesCentavos }) => diferencialEnQuetzalesCentavos !== 0,
    );
    return { partidas: [...cuentas.map(partidaDeCuenta), ...conversiones.map(partidaDeConversion)] };
  }
}
