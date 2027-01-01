import { describe, expect, it } from 'vitest';
import { ReglaDeDineroGuardadoAnulado } from './dinero-guardado-anulado.js';
import {
  ReglaDeAjusteDeConteoRegistrado,
  ReglaDeEntradaRegistrada,
  ReglaDeSalidaRegistrada,
} from './dinero-guardado.js';
import { descuadre, evento, lineasDe } from './pruebas-de-reglas.soporte.js';

const salida = {
  empresaId: 'empresa-1',
  salidaId: 'salida-1',
  fecha: '2026-12-10',
  destino: 'proveedor',
  efectivoCentavos: 336_000,
  pagoDeProveedorId: 'pago-1',
};

describe('salida del dinero guardado a un proveedor', () => {
  it('pasa por efectivo para pagos, la cuenta que acredita la partida del pago', () => {
    const plan = new ReglaDeSalidaRegistrada().planear(
      evento('cuentas-por-cobrar.salida_de_valores_registrada', salida),
      {} as never,
    );

    expect(lineasDe(plan)).toMatchObject([
      { rol: 'efectivo_para_pagos', debe: 336_000 },
      { rol: 'valores_por_depositar', haber: 336_000 },
    ]);
    expect(descuadre(plan)).toBe(0);
  });
});

describe('el dinero guardado de una compra ya pagada', () => {
  const puente = 'salidas_por_clasificar';

  it('sale contra la puente y la devolución vuelve por ella', () => {
    const compra = { ...salida, destino: 'compra', pagoDeCompraId: 'pago-2' };
    const sale = new ReglaDeSalidaRegistrada().planear(
      evento('cuentas-por-cobrar.salida_de_valores_registrada', compra),
      {} as never,
    );
    const entra = new ReglaDeEntradaRegistrada().planear(
      evento('cuentas-por-cobrar.entrada_de_valores_registrada', { ...salida, entradaId: 'entrada-1' }),
    );

    expect(lineasDe(sale)).toMatchObject([
      { rol: puente, debe: 336_000 },
      { rol: 'valores_por_depositar', haber: 336_000 },
    ]);
    expect(lineasDe(entra)).toMatchObject([
      { rol: 'valores_por_depositar', debe: 336_000 },
      { rol: puente, haber: 336_000 },
    ]);
  });
});

const ajuste = {
  empresaId: 'empresa-1',
  ajusteId: 'ajuste-1',
  conteoId: 'conteo-1',
  fecha: '2026-11-05',
  tipo: 'saldo_inicial',
  montoCentavos: 80_000,
  destinoDelFaltante: null,
};

const asentar = (datos: object) =>
  new ReglaDeAjusteDeConteoRegistrado().planear(evento('cuentas-por-cobrar.ajuste_de_conteo_registrado', datos), {
    fechaDeInicio: '2026-11-01',
  } as never);

describe('el efectivo contado al iniciar', () => {
  it('en el mes del inicio se asienta con la fecha de inicio, contra la puente', () => {
    const plan = asentar(ajuste);

    expect(plan).toMatchObject({
      partida: { fechaDelHecho: '2026-11-01', glosa: 'Efectivo contado al iniciar la contabilidad' },
    });
    expect(lineasDe(plan)).toMatchObject([
      { rol: 'valores_por_depositar', debe: 80_000 },
      { rol: 'puente_de_apertura', haber: 80_000 },
    ]);
  });

  it.each([
    ['contado en un mes posterior', { fecha: '2026-12-02' }],
    ['un sobrante del mes del inicio', { tipo: 'sobrante' }],
  ])('%s queda con su fecha', (_caso, cambios) => {
    const datos = { ...ajuste, ...cambios };

    expect(asentar(datos)).toMatchObject({ partida: { fechaDelHecho: datos.fecha } });
  });

  it.each([
    ['saldo_inicial', '2026-11-06', { forma: 'cancelar', sinVeto: true }],
    ['saldo_inicial', '2026-12-05', { forma: 'reversar' }],
    ['faltante', '2026-11-06', { forma: 'reversar' }],
  ])('anular un %s el %s: %j', (tipo, fechaDeAnulacion, cancelacion) => {
    const anulado = { ...ajuste, tipo, fechaDeAnulacion };
    const plan = new ReglaDeDineroGuardadoAnulado().planear(
      evento('cuentas-por-cobrar.ajuste_de_conteo_anulado', anulado),
    );

    expect(plan).toMatchObject({ cancelacion: { cancelacion } });
  });
});
