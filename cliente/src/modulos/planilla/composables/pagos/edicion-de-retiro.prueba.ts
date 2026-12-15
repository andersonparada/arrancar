import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Usuario } from '@/modulos/core/servicios/usuarios.api';
import {
  datosDeRetiro,
  nombreDelUsuario,
  opcionesDeCustodios,
  problemasDelRetiro,
  resumenDelRetiro,
  retiroCerrado,
} from './edicion-de-retiro';

beforeEach(() => setActivePinia(createPinia()));

const llena = { ...retiroCerrado(), medio: 'c', monto: '1500.50', fecha: '2026-12-10', custodioUsuarioId: 'u' };

describe('problemasDelRetiro', () => {
  it('una edición completa no tiene problemas', () => {
    expect(problemasDelRetiro(llena, '2026-12-15')).toEqual({});
  });

  it('pide cada dato que falta, con la chequera o la cuenta según la forma', () => {
    const vacia = problemasDelRetiro(retiroCerrado(), '2026-12-15');
    expect(Object.keys(vacia)).toEqual(['medio', 'monto', 'fecha', 'custodioUsuarioId']);
    expect(vacia.medio).toContain('cuenta');
    expect(problemasDelRetiro({ ...retiroCerrado(), forma: 'cheque' }, '2026-12-15').medio).toContain('chequera');
  });

  it('rechaza monto en cero, con más decimales y fechas futuras', () => {
    expect(problemasDelRetiro({ ...llena, monto: '0' }, '2026-12-15')).toHaveProperty('monto');
    expect(problemasDelRetiro({ ...llena, monto: '1.234' }, '2026-12-15')).toHaveProperty('monto');
    expect(problemasDelRetiro({ ...llena, fecha: '2026-12-16' }, '2026-12-15')).toHaveProperty('fecha');
  });
});

describe('datosDeRetiro', () => {
  it('una nota de débito lleva la cuenta y la boleta', () => {
    const datos = datosDeRetiro({ ...llena, referencia: ' B-1 ' }, 'k');
    expect(datos).toMatchObject({ forma: 'nota_de_debito', cuentaBancariaId: 'c', referencia: 'B-1' });
  });

  it('un cheque lleva la chequera y no la cuenta', () => {
    const datos = datosDeRetiro({ ...llena, forma: 'cheque' }, 'k');
    expect(datos).toMatchObject({ forma: 'cheque', chequeraId: 'c' });
    expect(datos).not.toHaveProperty('cuentaBancariaId');
  });
});

describe('opcionesDeCustodios', () => {
  const usuario = (id: string, nombres: string, extra: Partial<Usuario> = {}): Usuario =>
    ({
      id,
      nombres,
      apellidos: 'Paz',
      usuario: nombres.toLowerCase(),
      activo: true,
      empresas: [{ empresaId: 'e' }],
      ...extra,
    }) as Usuario;

  it('deja activos de la empresa, por nombre', () => {
    const opciones = opcionesDeCustodios(
      [
        usuario('2', 'Zoila'),
        usuario('1', 'Ana'),
        usuario('3', 'Beto', { activo: false }),
        usuario('4', 'Carla', { empresas: [] }),
      ],
      'e',
    );
    expect(opciones.map((o) => o.valor)).toEqual(['1', '2']);
    expect(nombreDelUsuario(usuario('1', 'Ana'))).toBe('Ana Paz');
  });
});

describe('resumenDelRetiro', () => {
  it('nombra al custodio y el medio', () => {
    const texto = resumenDelRetiro({ ...llena, forma: 'cheque' }, { custodio: 'Ana Paz', medio: 'Caja' });
    expect(texto).toContain('cheque a nombre de Ana Paz');
    expect(texto).toContain('Caja');
  });
});
