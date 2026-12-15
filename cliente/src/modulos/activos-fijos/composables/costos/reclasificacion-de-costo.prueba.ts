import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Activo } from '../../servicios/activos.api';
import type { Costo } from '../../servicios/costos.api';
import {
  destinosDeReclasificacion,
  erroresDeReclasificacion,
  mensajeDeReclasificacion,
  sePuedeReclasificar,
} from './reclasificacion-de-costo';

beforeEach(() => setActivePinia(createPinia()));

const costo = (cambios: Partial<Costo> = {}) =>
  ({
    origen: 'manual',
    estado: 'vigente',
    mejoraId: null,
    monto: '1500.00',
    claseDeCosto: 'flete',
    ...cambios,
  }) as Costo;

describe('reclasificar un costo (U-7)', () => {
  it('no se pasa el costo de Inventarios, el saldo inicial, el de una división, el de una mejora ni el anulado', () => {
    expect(sePuedeReclasificar(costo())).toBe(true);
    expect(sePuedeReclasificar(costo({ origen: 'linea_de_compra' }))).toBe(true);
    for (const origen of ['inventario', 'saldo_inicial', 'division'] as const)
      expect(sePuedeReclasificar(costo({ origen }))).toBe(false);
    expect(sePuedeReclasificar(costo({ mejoraId: 'm1' }))).toBe(false);
    expect(sePuedeReclasificar(costo({ estado: 'anulado' }))).toBe(false);
  });

  it('ofrece solo los otros activos en construcción', () => {
    const activos = [
      { id: 'a1', estado: 'en_construccion' },
      { id: 'a2', estado: 'en_construccion' },
      { id: 'a3', estado: 'en_uso' },
    ] as Activo[];

    expect(destinosDeReclasificacion(activos, 'a1').map((a) => a.id)).toEqual(['a2']);
  });

  it('el mensaje dice cuánto y de qué clase pasa', () => {
    expect(mensajeDeReclasificacion(costo())).toContain('1,500.00');
  });

  it('pide el destino y el motivo', () => {
    expect(Object.keys(erroresDeReclasificacion({ activoDestinoId: '', motivo: '' }))).toEqual([
      'activoDestinoId',
      'motivo',
    ]);
    expect(erroresDeReclasificacion({ activoDestinoId: 'a2', motivo: 'Error de obra' })).toEqual({});
  });
});
