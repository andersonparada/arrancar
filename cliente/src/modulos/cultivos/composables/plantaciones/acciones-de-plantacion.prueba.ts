import { describe, expect, it } from 'vitest';
import {
  accionesPosibles,
  faltaParaLaAccion,
  permisoDeAccion,
  type EdicionDeAccionDePlantacion,
} from './acciones-de-plantacion';

const edicion = (cambios: Partial<EdicionDeAccionDePlantacion>): EdicionDeAccionDePlantacion => ({
  abierta: true,
  accion: 'iniciar',
  fecha: '2026-12-20',
  texto: '',
  ...cambios,
});

describe('acciones de una plantación', () => {
  it('en formación solo se pasa a producción; en producción se anula el inicio o se retira', () => {
    expect(accionesPosibles('en_formacion')).toEqual(['iniciar']);
    expect(accionesPosibles('en_produccion')).toEqual(['anular_inicio', 'retirar']);
    expect(accionesPosibles('retirada')).toEqual([]);
    expect(accionesPosibles('perdida')).toEqual([]);
  });

  it('retirar exige su propio permiso', () => {
    expect(permisoDeAccion('retirar')).toBe('cultivos.plantaciones.retirar');
    expect(permisoDeAccion('iniciar')).toBe('cultivos.plantaciones.iniciar-produccion');
  });

  it('pasar a producción no pide texto, solo la fecha', () => {
    expect(faltaParaLaAccion(edicion({}))).toBeNull();
    expect(faltaParaLaAccion(edicion({ fecha: '' }))).toMatch(/fecha/);
  });

  it('retirar y anular piden la causa o el motivo', () => {
    expect(faltaParaLaAccion(edicion({ accion: 'retirar' }))).toMatch(/causa del retiro/);
    expect(faltaParaLaAccion(edicion({ accion: 'anular_inicio', texto: ' ' }))).toMatch(/motivo/);
    expect(faltaParaLaAccion(edicion({ accion: 'retirar', texto: 'Renovación' }))).toBeNull();
  });
});

describe('una plantación ligada a un activo que ya existía', () => {
  it('no ofrece anular el inicio ni retirar: eso se hace en Activos fijos', () => {
    expect(accionesPosibles('en_produccion', true)).toEqual([]);
  });
});
