import { describe, expect, it } from 'vitest';
import type { BalanceGeneral, FlujoDeEfectivo, SeccionComparativa } from '../servicios/estados.api';
import { avisoDelBalance, avisoDelFlujo } from './armado-de-estados';

const par = (actual = '0.00', anterior = '0.00') => ({ actual, anterior });
const seccion = (clave: string): SeccionComparativa => ({
  clave,
  nombre: clave,
  ...par('1.00', '1.00'),
  filas: [{ clave: 'x', nombre: 'x', ...par('1.00', '1.00') }],
});
const encabezado = {
  ejercicio: 2026,
  marco: 'niif_pymes' as const,
  edicion: '2015' as const,
  rotulo: 'r',
  firmantes: { representante: null, contador: null, registroDelContador: null },
};

const balance = (cuadra = true): BalanceGeneral => ({
  ...encabezado,
  corte: '2026-12-31',
  corteAnterior: '2025-12-31',
  secciones: ['activo_corriente', 'pasivo_corriente', 'patrimonio', 'activo_no_corriente'].map(seccion),
  totalActivo: par('2.00'),
  totalPasivo: par('1.00'),
  totalPatrimonio: par('1.00'),
  renglones: [],
  notas: [],
  cuadra,
});

const flujo = (cambios: Partial<FlujoDeEfectivo> = {}): FlujoDeEfectivo => ({
  ...encabezado,
  desde: '2026-01-01',
  hasta: '2026-12-31',
  desdeAnterior: '2025-01-01',
  hastaAnterior: '2025-12-31',
  operacion: seccion('operacion'),
  inversion: seccion('inversion'),
  financiamiento: seccion('financiamiento'),
  sinClasificar: par(),
  notas: [],
  renglones: [],
  variacionDelEfectivo: par('3.00'),
  efectivoAlInicio: par('1.00'),
  efectivoAlFinal: par('4.00'),
  cuadra: true,
  ...cambios,
});

describe('balance general', () => {
  it('avisa solo cuando no cuadra', () => {
    expect(avisoDelBalance(balance())).toBeNull();
    expect(avisoDelBalance(balance(false))).toMatch(/activo no es igual/);
  });
});

describe('flujo de efectivo', () => {
  it('avisa de las cuentas sin clase de flujo antes que del descuadre', () => {
    expect(avisoDelFlujo(flujo({ sinClasificar: par('5.00'), cuadra: false }))).toMatch(/sin clase de flujo/);
  });

  it('avisa del descuadre y calla cuando todo está en orden', () => {
    expect(avisoDelFlujo(flujo({ cuadra: false }))).toMatch(/efectivo/);
    expect(avisoDelFlujo(flujo())).toBeNull();
  });
});
