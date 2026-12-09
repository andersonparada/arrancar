import { beforeEach, describe, expect, it } from 'vitest';
import { operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { MonedasEnMemoria, TiposDeCambioEnMemoria } from '../../../pruebas/dobles-de-moneda.js';
import { ResolutorDeMonedaDelSaldo } from './resolutor-de-moneda-del-saldo.js';

const operador = operadorDePrueba();
let monedas: MonedasEnMemoria;
let tipos: TiposDeCambioEnMemoria;
let resolutor: ResolutorDeMonedaDelSaldo;

beforeEach(() => {
  monedas = new MonedasEnMemoria();
  tipos = new TiposDeCambioEnMemoria();
  resolutor = new ResolutorDeMonedaDelSaldo({ monedas, tiposDeCambio: tipos });
});

describe('la moneda de un saldo inicial', () => {
  it('sin moneda es quetzales, sin pedir ningún tipo', async () => {
    const conversion = await resolutor.resolver(operador, {}, '2026-01-01');

    expect(conversion).toEqual({ moneda: 'GTQ', tipoDeCambio: '1', fechaDelTipoDeCambio: null });
    expect(tipos.pedidos).toEqual([]);
  });

  it('en dólares toma el tipo del día anterior a la fecha de inicio', async () => {
    monedas.codigos = ['USD'];
    tipos.tipos.set('USD', { referencia: '7.5' });

    const conversion = await resolutor.resolver(operador, { moneda: 'usd' }, '2026-01-01');

    expect(conversion).toEqual({ moneda: 'USD', tipoDeCambio: '7.5', fechaDelTipoDeCambio: '2025-12-31' });
    expect(tipos.pedidos).toEqual([{ moneda: 'USD', fecha: '2025-12-31' }]);
  });

  it('con Multimoneda apagado rechaza la moneda extranjera', async () => {
    await expect(resolutor.resolver(operador, { moneda: 'USD' }, '2026-01-01')).rejects.toMatchObject({
      codigo: 'moneda_no_disponible',
    });
  });

  it('un tipo anterior por falta de publicación pide confirmación, y con ella se usa', async () => {
    monedas.codigos = ['USD'];
    tipos.tipos.set('USD', { referencia: '7.4', fechaDelTipo: '2025-12-29', motivoDelAnterior: 'falta_publicacion' });

    await expect(resolutor.resolver(operador, { moneda: 'USD' }, '2026-01-01')).rejects.toMatchObject({
      codigo: 'tipo_de_cambio_anterior_sin_confirmar',
    });
    const conversion = await resolutor.resolver(operador, { moneda: 'USD', confirmarTipoAnterior: true }, '2026-01-01');
    expect(conversion).toMatchObject({ tipoDeCambio: '7.4', fechaDelTipoDeCambio: '2025-12-29' });
  });

  it('un día sin cálculo (fin de semana) usa el tipo anterior sin pedir confirmación', async () => {
    monedas.codigos = ['USD'];
    tipos.tipos.set('USD', { referencia: '7.4', fechaDelTipo: '2025-12-26', motivoDelAnterior: 'dia_sin_calculo' });

    const conversion = await resolutor.resolver(operador, { moneda: 'USD' }, '2026-01-01');

    expect(conversion.fechaDelTipoDeCambio).toBe('2025-12-26');
  });
});
