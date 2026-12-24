import { describe, expect, it } from 'vitest';
import { precioQueRige, type PrecioVigente } from './reglas-de-precio.js';
import { RelatoDePrecios } from './relato-de-precios.js';
import { revisarPrecioNuevo, vigenciaSiguiente, type LoQueHayDelPrecio } from './revision-de-precio.js';

const precio = (valor: string, desde: string, cambios: Partial<PrecioVigente> = {}): PrecioVigente => ({
  id: `${valor}-${desde}`,
  formaDeLaborId: 'corte',
  localidadId: null,
  precio: valor,
  vigenteDesde: desde,
  motivo: null,
  ...cambios,
});

const hay = (cambios: Partial<LoQueHayDelPrecio> = {}): LoQueHayDelPrecio => ({
  hoy: '2026-12-23',
  propios: [precio('10.0000', '2026-01-01')],
  sustituidos: [],
  ultimoDiaConPrecio: null,
  relato: new RelatoDePrecios(new Map([['finca', 'Sur']]), true),
  ...cambios,
});

const nuevo = (valor: string, vigenteDesde = '2027-01-01', motivo: string | null = null) =>
  precio(valor, vigenteDesde, { id: 'nuevo', motivo });

describe('el precio que rige', () => {
  const precios = [
    precio('10', '2026-01-01'),
    precio('12', '2027-01-14'),
    precio('11', '2026-06-01', { localidadId: 'finca' }),
  ];
  const rige = (localidadId: string | null, fecha: string) =>
    precioQueRige(precios, { formaDeLaborId: 'corte', localidadId, fecha })?.precio ?? null;

  it('es el de la finca; si no tiene, el general vigente en esa fecha', () => {
    expect(rige('finca', '2027-02-01')).toBe('11');
    expect(rige('otra', '2027-01-13')).toBe('10');
    expect(rige('otra', '2027-01-14')).toBe('12');
    expect(rige('finca', '2026-03-01')).toBe('10');
    expect(rige(null, '2025-12-31')).toBeNull();
  });
});

describe('las reglas de un precio nuevo', () => {
  it('subir se puede desde cualquier fecha libre, también hacia atrás', () => {
    expect(revisarPrecioNuevo(nuevo('12', '2026-06-01'), hay())).toMatchObject({ esRebaja: false });
  });

  it('bajar pide motivo y solo desde hoy', () => {
    expect(() => revisarPrecioNuevo(nuevo('9.9999'), hay())).toThrow('motivo');
    expect(() => revisarPrecioNuevo(nuevo('9', '2026-12-22', 'acordado con la gente'), hay())).toThrow('desde hoy');
    expect(revisarPrecioNuevo(nuevo('9', '2026-12-23', 'acordado con la gente'), hay())).toMatchObject({
      esRebaja: true,
    });
  });

  it('rechaza una fecha con trabajo anotado y propone el día siguiente', () => {
    const conTrabajo = hay({ ultimoDiaConPrecio: '2026-12-31' });
    expect(() => revisarPrecioNuevo(nuevo('12', '2026-12-31'), conTrabajo)).toThrow('2027-01-01');
  });

  it('lo nuevo llega hasta el siguiente precio del mismo destino, y sin sitio libre lo dice', () => {
    const propios = [precio('10', '2026-03-10'), precio('11', '2026-03-05', { localidadId: 'finca' })];
    expect(vigenciaSiguiente(nuevo('10', '2026-03-08'), propios)).toBe('2026-03-10');
    expect(vigenciaSiguiente(nuevo('10', '2026-03-10'), propios)).toBeNull();

    const pagadoHastaElSiguiente = hay({ propios, ultimoDiaConPrecio: '2026-03-09' });
    expect(() => revisarPrecioNuevo(nuevo('10', '2026-03-08'), pagadoHastaElSiguiente)).toThrow('ya rige otro precio');
  });

  it('no deja esconder una rebaja poniendo antes un precio más alto', () => {
    const propios = [precio('10', '2026-01-01'), precio('12', '2027-02-01')];
    expect(() => revisarPrecioNuevo(nuevo('15'), hay({ propios }))).toThrow('01/02/2027');
  });

  it('solo mira el siguiente: un precio posterior que no lo es no rechaza', () => {
    const propios = [
      precio('14', '2026-01-01'),
      precio('12', '2027-01-05', { motivo: 'acordado con la gente' }),
      precio('13', '2027-01-10'),
    ];
    expect(revisarPrecioNuevo(nuevo('15'), hay({ propios }))).toMatchObject({ esRebaja: false });
  });

  it('no admite dos precios desde el mismo día', () => {
    const propios = [precio('12', '2027-01-01')];
    expect(() => revisarPrecioNuevo(nuevo('15'), hay({ propios }))).toThrow('desde esa fecha');
  });
});
