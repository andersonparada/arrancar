import { describe, expect, it } from 'vitest';
import { ReglaDeSalidaRegistrada } from './dinero-guardado.js';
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
