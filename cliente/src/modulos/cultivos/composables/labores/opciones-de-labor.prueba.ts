import { describe, expect, it } from 'vitest';
import type { Jornalero } from '../../servicios/jornaleros.api';
import type { TipoDeLabor } from '../../servicios/tipos-de-labor.api';
import {
  opcionesDeCiclosParaLabor,
  opcionesDeJornaleros,
  opcionesDeParcelasDelCiclo,
  opcionesDeTiposDeLabor,
  tiposEnFichas,
} from './opciones-de-labor';

const tipo = (id: string, nombre: string, activo = true): TipoDeLabor => ({
  id,
  nombre,
  rubroId: 'r',
  aplicaInsumos: false,
  esCosecha: false,
  esTransformacion: false,
  unidadSugerida: null,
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

describe('ciclos y parcelas para registrar una labor', () => {
  const ciclo = (id: string, codigo: string) => ({
    id,
    codigo,
    nombre: 'Tabaco',
    localidadId: 'l',
    estado: 'en_curso' as const,
    baseDeLaCosecha: null,
    parcelas: [
      { parcelaId: 'p2', parcelaCodigo: 'B', parcelaNombre: 'Baja', areaSembradaM2: '4000.00' },
      { parcelaId: 'p1', parcelaCodigo: 'A', parcelaNombre: 'Alta', areaSembradaM2: '6000.00' },
    ],
  });

  it('quien no ve ciclos igual elige entre los abiertos que entrega el catálogo, por nombre', () => {
    const opciones = opcionesDeCiclosParaLabor([ciclo('c2', 'CI-2'), ciclo('c1', 'CI-1')], []);
    expect(opciones.map(({ texto }) => texto)).toEqual(['Elija el ciclo', 'CI-1 · Tabaco', 'CI-2 · Tabaco']);
  });

  it('las parcelas salen del ciclo del catálogo, por nombre', () => {
    const textos = opcionesDeParcelasDelCiclo(ciclo('c1', 'CI-1')).map(({ texto }) => texto);
    expect(textos).toEqual(['Todo el ciclo', 'A · Alta', 'B · Baja']);
  });
});
