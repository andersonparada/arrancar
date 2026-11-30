import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { detallesDeCuentaBancaria } from './composables/cuentas-bancarias/detalles-de-cuenta-bancaria';
import { TEXTOS_DE_TARJETA } from './textos-de-tarjeta';
import type { CuentaBancaria } from './servicios/cuentas-bancarias.api';

describe('tarjeta de crédito: número y datos opcionales', () => {
  it('la ayuda del número pide el número de cuenta del estado de cuenta, no una referencia', () => {
    expect(TEXTOS_DE_TARJETA.numeroDeCuenta.texto).toContain('número de cuenta del estado de cuenta');
    expect(TEXTOS_DE_TARJETA.numeroDeCuenta.texto).not.toContain('Visa empresarial');
  });

  it('la ficha rotula el número como número de cuenta del estado de cuenta', () => {
    const tarjeta = { tipo: 'tarjeta_de_credito', numero: '123', limiteDeCredito: null } as unknown as CuentaBancaria;
    expect(detallesDeCuentaBancaria(tarjeta).map((d) => d.etiqueta)).toContain('Número de cuenta del estado de cuenta');
  });

  it('solo los últimos 4 dígitos son obligatorios', () => {
    const fuente = readFileSync(
      new URL('./componentes/cuentas-bancarias/CamposDeTarjeta.vue', import.meta.url),
      'utf8',
    );
    expect(fuente.match(/^\s+requerido$/gm)).toHaveLength(1);
  });
});
