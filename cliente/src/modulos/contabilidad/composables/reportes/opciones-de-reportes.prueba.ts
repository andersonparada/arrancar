import { describe, expect, it } from 'vitest';
import type { Cuenta } from '../../servicios/cuentas.api';
import {
  OPCIONES_DE_TIPO_DEL_DIARIO,
  opcionesDeCuentasDeReporte,
  opcionesDeTercerosDeReporte,
} from './opciones-de-reportes';

const cuenta = (id: string, codigo: string, extra: Partial<Cuenta> = {}): Cuenta =>
  ({ id, codigo, nombre: `Cuenta ${codigo}`, esDeDetalle: true, activo: true, ...extra }) as Cuenta;

describe('opcionesDeCuentasDeReporte', () => {
  const cuentas = [
    cuenta('c', '1.10'),
    cuenta('a', '1.2', { esDeDetalle: false }),
    cuenta('b', '1.3', { activo: false }),
  ];

  it('ordena por código como número y marca las inactivas', () => {
    const textos = opcionesDeCuentasDeReporte(cuentas, false).map((o) => o.texto);
    expect(textos).toEqual(['1.2 · Cuenta 1.2', '1.3 · Cuenta 1.3 (inactiva)', '1.10 · Cuenta 1.10']);
  });

  it('solo de detalle deja fuera las de arriba', () => {
    expect(opcionesDeCuentasDeReporte(cuentas, true).map((o) => o.valor)).toEqual(['b', 'c']);
  });

  it('agrega la opción vacía al inicio si se pide', () => {
    expect(opcionesDeCuentasDeReporte(cuentas, true, 'Todas')[0]).toEqual({ valor: '', texto: 'Todas' });
  });
});

describe('opcionesDeTercerosDeReporte', () => {
  it('ordena por nombre con «Todos» primero', () => {
    const opciones = opcionesDeTercerosDeReporte([
      { id: '2', nombreMostrar: 'Zeta' },
      { id: '1', nombreMostrar: 'Álvarez' },
    ]);
    expect(opciones.map((o) => o.texto)).toEqual(['Todos los terceros', 'Álvarez', 'Zeta']);
  });
});

describe('OPCIONES_DE_TIPO_DEL_DIARIO', () => {
  it('incluye los tipos que no se escriben a mano', () => {
    const valores = OPCIONES_DE_TIPO_DEL_DIARIO.map((o) => o.valor);
    expect(valores).toContain('automatica');
    expect(valores).toContain('cierre');
    expect(valores[0]).toBe('');
  });
});
