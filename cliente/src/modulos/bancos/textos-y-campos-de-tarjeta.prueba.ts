import { describe, expect, it } from 'vitest';
import { detallesDeCuentaBancaria } from './composables/cuentas-bancarias/detalles-de-cuenta-bancaria';
import { TEXTOS_DE_TARJETA } from './textos-de-tarjeta';
import type { CuentaBancaria } from './servicios/cuentas-bancarias.api';

const camposDeTarjeta = import.meta.glob<string>('./componentes/cuentas-bancarias/CamposDeTarjeta.vue', {
  query: '?raw',
  import: 'default',
  eager: true,
});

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
    const fuente = camposDeTarjeta['./componentes/cuentas-bancarias/CamposDeTarjeta.vue'];
    expect(fuente?.match(/^\s+requerido$/gm)).toHaveLength(1);
  });
});
