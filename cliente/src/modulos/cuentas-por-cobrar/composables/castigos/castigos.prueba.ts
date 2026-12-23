import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Castigo, PropuestaDeCastigo } from '../../servicios/tipos-de-castigos';
import {
  castigoNuevo,
  erroresDeLaRecuperacion,
  erroresDelCastigo,
  OPCIONES_DE_CAUSA,
  recuperacionNueva,
  resumenDelCastigo,
  sePuedeCastigar,
  solicitudDeCastigo,
} from './edicion-de-castigo';
import { consultaDeCastigos, detallesDeLaFicha, motivoDeNoAnularCastigo, sePuedeRecuperar } from './fichas-de-castigo';

const propuesta: PropuestaDeCastigo = {
  cargoId: 'c1',
  documento: 'A-1',
  clienteNombre: 'Ana',
  saldo: '100.00',
  fechaMinima: '2026-03-10',
  avisos: [],
};

const castigo: Castigo = {
  id: 'k1',
  numero: '3/2026',
  clienteId: 't1',
  clienteNombre: 'Ana',
  cargoId: 'c1',
  documento: 'A-1',
  fecha: '2026-04-01',
  monto: '80.00',
  recuperado: '30.00',
  causa: 'insolvencia',
  motivo: 'Cerró',
  respaldo: 'Cartas',
  tieneArchivo: false,
  estado: 'vigente',
  motivoDeAnulacion: null,
  recuperaciones: [
    { id: 'r1', castigoId: 'k1', fecha: '2026-05-01', monto: '30.00', motivo: 'Pagó', estado: 'vigente' },
  ],
  avisos: [],
};

const completa = { ...castigoNuevo('100.00'), causa: 'otra' as const, motivo: ' Se fue ', respaldo: ' Acta ' };

beforeEach(() => setActivePinia(createPinia()));

describe('castigar', () => {
  it('solo ofrece castigar cargos vigentes que todavía deben', () => {
    expect(sePuedeCastigar({ clase: 'cargo', estado: 'vigente', saldo: '1.00' })).toBe(true);
    expect(sePuedeCastigar({ clase: 'cargo', estado: 'vigente', saldo: '0.00' })).toBe(false);
    expect(sePuedeCastigar({ clase: 'cargo', estado: 'anulado', saldo: '1.00' })).toBe(false);
    expect(sePuedeCastigar({ clase: 'abono', estado: 'vigente', saldo: '1.00' })).toBe(false);
  });

  it('ordena las causas por nombre', () => {
    const textos = OPCIONES_DE_CAUSA.slice(1).map(({ texto }) => texto);
    expect(textos).toEqual([...textos].sort((a, b) => a.localeCompare(b, 'es')));
  });

  it('pide lo que falta y no deja pasar del saldo ni antes de la fecha mínima', () => {
    const errores = erroresDelCastigo({ ...castigoNuevo('100.01'), fecha: '2026-03-09' }, propuesta);
    expect(Object.keys(errores).sort()).toEqual(['causa', 'fecha', 'monto', 'motivo', 'respaldo']);
    expect(erroresDelCastigo(completa, propuesta)).toEqual({});
  });

  it('rechaza un archivo que no sea PDF ni foto', () => {
    const archivo = new File(['x'], 'a.txt', { type: 'text/plain' });
    expect(erroresDelCastigo({ ...completa, archivo }, propuesta).archivo).toBeDefined();
  });

  it('manda lo escrito sin espacios y sin fecha cuando es hoy', () => {
    expect(solicitudDeCastigo('c1', completa)).toEqual({
      cargoId: 'c1',
      monto: '100.00',
      causa: 'otra',
      motivo: 'Se fue',
      respaldo: 'Acta',
    });
  });

  it('resume cuánto quedará debiendo', () => {
    expect(resumenDelCastigo(propuesta, '40')).toContain('60.00');
    expect(resumenDelCastigo(propuesta, '200')).not.toContain('quedará');
  });
});

describe('recuperar y anular', () => {
  it('propone lo que falta por recuperar y no deja pasarlo', () => {
    expect(recuperacionNueva(castigo).monto).toBe('50.00');
    const errores = erroresDeLaRecuperacion({ monto: '50.01', motivo: '', fecha: '2026-03-31' }, castigo);
    expect(Object.keys(errores).sort()).toEqual(['fecha', 'monto', 'motivo']);
  });

  it('solo recupera lo vigente con algo pendiente', () => {
    expect(sePuedeRecuperar(castigo)).toBe(true);
    expect(sePuedeRecuperar({ ...castigo, recuperado: '80.00' })).toBe(false);
    expect(sePuedeRecuperar({ ...castigo, estado: 'anulado' })).toBe(false);
  });

  it('explica que primero se anulan las recuperaciones vigentes', () => {
    expect(motivoDeNoAnularCastigo(castigo)).toContain('anule primero');
    expect(motivoDeNoAnularCastigo({ recuperaciones: [] })).toBeNull();
  });

  it('filtra y muestra la ficha', () => {
    expect(consultaDeCastigos({ clienteId: null, estado: '' }, 2)).toEqual({ pagina: 2, limite: 50 });
    expect(consultaDeCastigos({ clienteId: 't1', estado: 'anulado' }, 1)).toMatchObject({
      clienteId: 't1',
      estado: 'anulado',
    });
    expect(detallesDeLaFicha(castigo).map(({ etiqueta }) => etiqueta)).toContain('Causa');
  });
});
