import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import type { DatosDeDescuento } from './datos-de-descuento.js';
import { propioDeLaClase } from './datos-de-descuento.soporte.js';
import { DescuentoProgramado } from './descuento-programado.js';
import { MontoTotalMenorQueLoCobrado } from './errores-de-descuento.js';

const datos = (montoTotalCentavos: number): DatosDeDescuento => ({
  trabajadorId: 't1',
  conceptoId: 'c1',
  clase: 'deuda_con_el_patrono',
  forma: 'cuota',
  cuotaCentavos: 4_000,
  porcentaje: null,
  montoTotalCentavos,
  fechaDeInicio: '2026-03-01',
  juzgado: null,
  expediente: null,
  fechaDeNotificacion: null,
  beneficiarioTerceroId: null,
  autorizacionEscrita: false,
  alcanzaAguinaldoYBono14: false,
  incluyeBonificacion: false,
  alimentosAtrasadosDesde: null,
  ...propioDeLaClase('deuda_con_el_patrono'),
});

const deuda = () =>
  DescuentoProgramado.crear(Identificador.nuevo<'Empresa'>(), {
    datos: datos(50_000),
    ubicacion: { localidadId: 'loc', grupoDePagoId: 'grupo' },
  });

describe('corregir un descuento con lo ya cobrado (§37.13)', () => {
  it('el monto total no baja de lo cobrado: sin esto se condonaría de más y el saldo quedaría negativo', () => {
    expect(() => deuda().corregir(datos(10_000), 40_000)).toThrow(MontoTotalMenorQueLoCobrado);
  });

  it('bajarlo hasta lo cobrado condona solo el saldo real', () => {
    expect(deuda().corregir(datos(40_000), 40_000)).toBe(10_000);
  });
});
