import { describe, expect, it } from 'vitest';
import type { Jornalero } from '../../servicios/jornaleros.api';
import type { TipoDeLabor } from '../../servicios/tipos-de-labor.api';
import { opcionesDeJornaleros, opcionesDeTiposDeLabor, tiposEnFichas } from './opciones-de-labor';

const tipo = (id: string, nombre: string, activo = true): TipoDeLabor => ({
  id,
  nombre,
  rubroId: 'r',
  aplicaInsumos: false,
  esCosecha: false,
  esTransformacion: false,
  activo,
  rubroNombre: null,
});

describe('labores en fichas', () => {
  const todos = ['Siembra', 'Riego', 'Deshierbe', 'Aporque', 'Poda', 'Fumigación', 'Cosecha', 'Abonado'].map(
    (nombre, indice) => tipo(`t${indice}`, nombre),
  );

  it('pone primero las más usadas y completa con las demás por nombre, hasta seis', () => {
    const fichas = tiposEnFichas([{ id: 't6', nombre: 'Cosecha', rubroId: 'r' }], todos);
    expect(fichas).toHaveLength(6);
    expect(fichas.map(({ nombre }) => nombre)).toEqual([
      'Cosecha',
      'Abonado',
      'Aporque',
      'Deshierbe',
      'Fumigación',
      'Poda',
    ]);
  });

  it('no ofrece labores inactivas', () => {
    const fichas = tiposEnFichas(
      [{ id: 'x', nombre: 'Vieja', rubroId: 'r' }],
      [tipo('x', 'Vieja', false), tipo('y', 'Riego')],
    );
    expect(fichas).toEqual([{ id: 'y', nombre: 'Riego' }]);
  });

  it('el selector de las demás va por nombre y sin inactivas', () => {
    const opciones = opcionesDeTiposDeLabor([tipo('b', 'Riego'), tipo('a', 'Abonado'), tipo('c', 'Vieja', false)]);
    expect(opciones.map(({ texto }) => texto)).toEqual(['Otra labor…', 'Abonado', 'Riego']);
  });
});

describe('jornaleros para elegir', () => {
  const jornalero = (id: string, nombre: string, extra: Partial<Jornalero> = {}): Jornalero => ({
    id,
    nombre,
    dpi: null,
    terceroId: null,
    afiliadoIgss: true,
    numeroDeAfiliacion: null,
    activo: true,
    ...extra,
  });

  it('marca a quien no está en el IGSS, omite a los inactivos y a los ya elegidos, por nombre', () => {
    const opciones = opcionesDeJornaleros(
      [
        jornalero('1', 'Zoila'),
        jornalero('2', 'Beto', { afiliadoIgss: false }),
        jornalero('3', 'Carlos', { activo: false }),
        jornalero('4', 'Ana'),
      ],
      ['4'],
    );
    expect(opciones.map(({ texto }) => texto)).toEqual(['Elija el jornalero', 'Beto (sin IGSS)', 'Zoila']);
  });
});
