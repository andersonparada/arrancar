import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { AsuetoDeEmpresa, AsuetoDeEmpresaInvalido, type DatosDeAsuetoDeEmpresa } from './asueto-de-empresa.js';

const EMPRESA = Identificador.desde<'Empresa'>('11111111-1111-4111-8111-111111111111');

const anual: DatosDeAsuetoDeEmpresa = {
  localidadId: '22222222-2222-4222-8222-222222222222',
  nombre: ' Día del trabajador de la finca ',
  repeticion: 'anual',
  mes: 6,
  dia: 24,
  fecha: null,
  medioDia: false,
  activo: true,
};

describe('AsuetoDeEmpresa', () => {
  it('guarda el nombre limpio', () => {
    expect(AsuetoDeEmpresa.crear(EMPRESA, anual).instantanea().nombre).toBe('Día del trabajador de la finca');
  });

  it('una asueto anual lleva mes y día reales, y no fecha', () => {
    expect(() => AsuetoDeEmpresa.crear(EMPRESA, { ...anual, mes: 13 })).toThrow(AsuetoDeEmpresaInvalido);
    expect(() => AsuetoDeEmpresa.crear(EMPRESA, { ...anual, mes: 4, dia: 31 })).toThrow(AsuetoDeEmpresaInvalido);
    expect(() => AsuetoDeEmpresa.crear(EMPRESA, { ...anual, mes: 2, dia: 29 })).toThrow(AsuetoDeEmpresaInvalido);
    expect(() => AsuetoDeEmpresa.crear(EMPRESA, { ...anual, mes: null })).toThrow(AsuetoDeEmpresaInvalido);
    expect(() => AsuetoDeEmpresa.crear(EMPRESA, { ...anual, fecha: '2026-06-24' })).toThrow(AsuetoDeEmpresaInvalido);
  });

  it('un asueto de una fecha lleva una fecha real, y no mes ni día', () => {
    const unica = { ...anual, repeticion: 'unica' as const, mes: null, dia: null, fecha: '2026-04-02' };

    expect(AsuetoDeEmpresa.crear(EMPRESA, unica).instantanea().fecha).toBe('2026-04-02');
    expect(() => AsuetoDeEmpresa.crear(EMPRESA, { ...unica, fecha: '2026-02-30' })).toThrow(AsuetoDeEmpresaInvalido);
    expect(() => AsuetoDeEmpresa.crear(EMPRESA, { ...unica, fecha: null })).toThrow(AsuetoDeEmpresaInvalido);
    expect(() => AsuetoDeEmpresa.crear(EMPRESA, { ...unica, mes: 4, dia: 2 })).toThrow(AsuetoDeEmpresaInvalido);
  });

  it('sin localidad rige en todas las de la empresa', () => {
    expect(AsuetoDeEmpresa.crear(EMPRESA, { ...anual, localidadId: null }).instantanea().localidadId).toBeNull();
  });

  it('el nombre no pasa de 80 caracteres', () => {
    expect(() => AsuetoDeEmpresa.crear(EMPRESA, { ...anual, nombre: 'x'.repeat(81) })).toThrow(AsuetoDeEmpresaInvalido);
  });
});
