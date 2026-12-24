import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  alternarCargo,
  aperturaVacia,
  AVISO_DE_DOS_CLASES,
  erroresDeApertura,
  marcarTodos,
  solicitudDeApertura,
  totalDeApertura,
} from './edicion-de-apertura';
import { diaDelCorte, motivoDeSoloLectura } from './estado-de-la-carga';

const cargos = [
  { id: 'a', saldo: '100.00', tipo: 'factura' },
  { id: 'b', saldo: '50.50', tipo: 'factura_cambiaria' },
];

beforeEach(() => setActivePinia(createPinia()));

describe('la cuenta de apertura', () => {
  it('marca, desmarca y suma', () => {
    const todos = marcarTodos(cargos);
    expect(totalDeApertura(todos)).toBe('150.50');
    expect(alternarCargo(todos, cargos[0]!)).toEqual({ b: '50.50' });
    expect(alternarCargo({}, cargos[1]!)).toEqual({ b: '50.50' });
  });

  it('exige documentos, montos que caben y motivo', () => {
    expect(Object.keys(erroresDeApertura(aperturaVacia(), cargos)).sort()).toEqual(['documentos', 'motivo']);
    const errores = erroresDeApertura({ montos: { a: '100.01', b: '0' }, motivo: 'ya cobrado', fecha: '' }, cargos);
    expect(Object.keys(errores).sort()).toEqual(['a', 'b']);
  });

  it('no mezcla facturas con cargos sin factura', () => {
    const conOtro = [...cargos, { id: 'c', saldo: '10.00', tipo: 'otro_cargo' }];
    const mezcla = { montos: { a: '10', c: '10' }, motivo: 'ya cobrado', fecha: '' };
    expect(erroresDeApertura(mezcla, conOtro)).toEqual({ documentos: AVISO_DE_DOS_CLASES });
    expect(erroresDeApertura({ ...mezcla, montos: { c: '10' } }, conOtro)).toEqual({});
  });

  it('arma la solicitud sin fecha si no se escribió', () => {
    expect(solicitudDeApertura('c1', { montos: { a: '10' }, motivo: ' ok ', fecha: '' })).toEqual({
      clienteId: 'c1',
      aplicaciones: [{ cargoId: 'a', monto: '10' }],
      motivo: 'ok',
    });
  });
});

describe('el estado de la carga', () => {
  it('el corte es el día anterior al inicio', () => {
    expect(diaDelCorte('2026-03-01')).toBe('2026-02-28');
  });

  it('explica por qué no se puede cargar', () => {
    const abierta = { fechaDeInicio: '2026-01-01', cerrada: false };
    expect(motivoDeSoloLectura(abierta, true)).toBeNull();
    expect(motivoDeSoloLectura(abierta, false)).toContain('cartera');
    expect(motivoDeSoloLectura({ ...abierta, cerrada: true }, true)).toContain('cerró');
    expect(motivoDeSoloLectura({ fechaDeInicio: null, cerrada: false }, true)).toContain('fecha de inicio');
  });
});
