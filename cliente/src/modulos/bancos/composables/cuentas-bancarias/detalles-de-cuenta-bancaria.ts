import { formatearMonto, formatearOpcion, formatearTexto } from '@/modulos/core/utilidades/formato';
import { OPCIONES_DE_TIPO } from './edicion-de-cuenta-bancaria';
import { esTarjeta } from './tarjeta-de-credito';
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import type { CuentaBancaria } from '../../servicios/cuentas-bancarias.api';

/** Lo que solo tiene una tarjeta de crédito: sus últimos 4, límite, corte y días para pagar. */
const detallesDeTarjeta = (registro: CuentaBancaria): DetalleDeRegistro[] => [
  { etiqueta: 'Últimos 4 dígitos', valor: formatearTexto(registro.ultimos4) },
  {
    etiqueta: 'Límite de crédito',
    valor: registro.limiteDeCredito === null ? '—' : formatearMonto(registro.limiteDeCredito, registro.moneda),
  },
  { etiqueta: 'Día de corte', valor: formatearTexto(registro.diaDeCorte) },
  { etiqueta: 'Días para pagar', valor: formatearTexto(registro.diasParaPagar) },
];

/**
 * Lo que muestra la tarjeta de la cuenta bancaria además de nombre corto, ya
 * con formato. El saldo va aparte, destacado (ver `#destacado` de la tarjeta).
 */
export const detallesDeCuentaBancaria = (registro: CuentaBancaria): DetalleDeRegistro[] => [
  { etiqueta: 'Banco', valor: formatearTexto(registro.bancoNombre) },
  {
    etiqueta: esTarjeta(registro) ? 'Número de cuenta del estado de cuenta' : 'Número de cuenta',
    valor: formatearTexto(registro.numero),
  },
  { etiqueta: 'Tipo', valor: formatearOpcion(OPCIONES_DE_TIPO, registro.tipo) },
  { etiqueta: 'Moneda', valor: registro.moneda },
  ...(esTarjeta(registro) ? detallesDeTarjeta(registro) : []),
  { etiqueta: 'Observaciones', valor: formatearTexto(registro.observaciones) },
];
