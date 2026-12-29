import { describe, expect, it } from 'vitest';
import type { BalanceGeneral, FlujoDeEfectivo, SeccionComparativa } from '../servicios/estados.api';
import { avisoDelBalance, avisoDelFlujo, filasDelBalance, filasDelFlujo } from './armado-de-estados';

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
  variacionDelEfectivo: par('3.00'),
  efectivoAlInicio: par('1.00'),
  efectivoAlFinal: par('4.00'),
  cuadra: true,
  ...cambios,
});

describe('balance general', () => {
  it('agrupa las secciones de activo, pasivo y patrimonio con su total al final de cada grupo', () => {
    const claves = filasDelBalance(balance()).map((f) => f.clave);
    expect(claves.filter((c) => c.startsWith('total_'))).toEqual(['total_activo', 'total_pasivo', 'total_patrimonio']);
    expect(claves.indexOf('activo_no_corriente')).toBeLessThan(claves.indexOf('total_activo'));
    expect(claves.indexOf('total_activo')).toBeLessThan(claves.indexOf('pasivo_corriente'));
    expect(claves.indexOf('total_pasivo')).toBeLessThan(claves.indexOf('patrimonio'));
  });

  it('avisa solo cuando no cuadra', () => {
    expect(avisoDelBalance(balance())).toBeNull();
    expect(avisoDelBalance(balance(false))).toMatch(/activo no es igual/);
  });
});

describe('flujo de efectivo', () => {
  it('termina con la variación y el efectivo al inicio y al final', () => {
    const claves = filasDelFlujo(flujo()).map((f) => f.clave);
    expect(claves.slice(-3)).toEqual(['variacion', 'inicio', 'final']);
    expect(claves).not.toContain('sin_clasificar');
  });

  it('muestra las cuentas sin clase de flujo solo si las hay, y lo avisa antes que el descuadre', () => {
    const conPendientes = flujo({ sinClasificar: par('5.00'), cuadra: false });
    expect(filasDelFlujo(conPendientes).map((f) => f.clave)).toContain('sin_clasificar');
    expect(avisoDelFlujo(conPendientes)).toMatch(/sin clase de flujo/);
  });

  it('avisa del descuadre y calla cuando todo está en orden', () => {
    expect(avisoDelFlujo(flujo({ cuadra: false }))).toMatch(/efectivo/);
    expect(avisoDelFlujo(flujo())).toBeNull();
  });
});
