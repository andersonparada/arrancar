import { describe, expect, it } from 'vitest';
import { FiltroDeAuditoriaSensible } from './filtro-de-auditoria-sensible.js';
import type { RecursosSensibles } from './puertos/recursos-sensibles.js';

const recursos: RecursosSensibles = {
  permisoDe: (recurso) => {
    if (recurso.startsWith('planilla.trabajadores')) return 'planilla.montos.ver';
    return recurso === 'planilla.oculto' ? 'planilla.oculto.ver' : undefined;
  },
  ocultaExistencia: (recurso) => recurso === 'planilla.oculto',
  exigeVerTodo: (recurso) => recurso === 'planilla.trabajadores.todo',
};
const filtro = new FiltroDeAuditoriaSensible(recursos);
const cuenta = { recurso: 'planilla.trabajadores', anterior: { numeroDeCuenta: '****1234' } };
const abierta = { recurso: 'terceros.contactos', anterior: { nombre: 'Ana' } };

describe('filtro de auditoría sensible', () => {
  it('sin el permiso deja la entrada sin contenido', () => {
    const [vista] = filtro.filtrar([cuenta], new Set(['planilla.trabajadores.ver']));

    expect(vista).toEqual({ recurso: 'planilla.trabajadores', anterior: null });
  });

  it('con el permiso entrega la entrada completa', () => {
    expect(filtro.filtrar([cuenta], new Set(['planilla.montos.ver']))).toEqual([cuenta]);
  });

  it('no toca los recursos que no son sensibles ni modifica la lista original', () => {
    const original = [cuenta, abierta];

    expect(filtro.filtrar(original, new Set())[1]).toBe(abierta);
    expect(original[0]?.anterior).not.toBeNull();
  });

  it('sin el permiso deja sin motivo la entrada de un recurso sensible', () => {
    const entrada = { ...cuenta, motivo: 'Dato revelador' };

    expect(filtro.filtrar([entrada], new Set())[0]).toEqual({ ...cuenta, anterior: null, motivo: null });
    expect(filtro.filtrar([entrada], new Set(['planilla.montos.ver']))[0]?.motivo).toBe('Dato revelador');
  });

  it('un recurso que oculta su existencia desaparece para quien no tiene el permiso', () => {
    const oculta = { recurso: 'planilla.oculto', anterior: { fecha: '2026-01-01' }, motivo: 'x' };

    expect(filtro.filtrar([oculta, abierta], new Set())).toEqual([abierta]);
    expect(filtro.filtrar([oculta, abierta], new Set(['planilla.oculto.ver']))).toEqual([oculta, abierta]);
  });

  it('un recurso que exige ver todo sale sin contenido salvo que el lector diga que el usuario lo ve entero', () => {
    const entrada = { ...cuenta, recurso: 'planilla.trabajadores.todo' };
    const permisos = new Set(['planilla.montos.ver']);

    expect(filtro.filtrar([entrada], permisos)).toEqual([{ ...entrada, anterior: null }]);
    expect(filtro.filtrar([entrada], permisos, new Set([entrada.recurso]))).toEqual([entrada]);
    expect(filtro.filtrar([entrada], new Set(), new Set([entrada.recurso]))[0]?.anterior).toBeNull();
  });

  it('`puedeVer` falla cerrado en un recurso que exige ver todo', () => {
    const recurso = 'planilla.trabajadores.todo';
    const permisos = new Set(['planilla.montos.ver']);

    expect(filtro.puedeVer(recurso, permisos)).toBe(false);
    expect(filtro.puedeVer(recurso, permisos, new Set([recurso]))).toBe(true);
    expect(filtro.puedeVer(recurso, new Set(), new Set([recurso]))).toBe(false);
  });

  it('quien tiene el permiso sin ver todo sigue viendo que hubo el cambio en un recurso que oculta su existencia', () => {
    const deTodo = new FiltroDeAuditoriaSensible({ ...recursos, exigeVerTodo: () => true });
    const oculta = { recurso: 'planilla.oculto', anterior: { fecha: '2026-01-01' } };

    expect(deTodo.filtrar([oculta], new Set(['planilla.oculto.ver']))).toEqual([{ ...oculta, anterior: null }]);
    expect(deTodo.filtrar([oculta], new Set())).toEqual([]);
  });
});
