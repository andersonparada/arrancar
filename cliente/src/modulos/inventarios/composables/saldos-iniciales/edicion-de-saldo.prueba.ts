import { describe, expect, it } from 'vitest';
import {
  ayudaDeTipo,
  datosDeSaldo,
  edicionDeSaldo,
  erroresDeSaldo,
  saldoVacio,
  vencimientoDelLote,
  vencimientoPropuesto,
  lotePropuesto,
} from './edicion-de-saldo';
import { saldoDePrueba } from './saldos-de-prueba.soporte';

const sinLote = { manejaLotes: false, manejaVencimiento: false };
const conLote = { manejaLotes: true, manejaVencimiento: true };
const completo = () => ({
  ...saldoVacio('b1'),
  articuloId: 'a1',
  cantidad: '10',
  costoTotal: '100.50',
});

describe('edición de un renglón de saldo inicial', () => {
  it('un renglón completo no tiene errores', () => {
    expect(erroresDeSaldo(completo(), sinLote)).toEqual({});
  });

  it('dice qué falta y cómo corregirlo', () => {
    const errores = erroresDeSaldo(saldoVacio(), sinLote);
    expect(Object.keys(errores).sort()).toEqual(['articuloId', 'bodegaId', 'cantidad', 'costoTotal']);
    expect(errores.costoTotal).toMatch(/hasta 2 decimales/);
  });

  it('un costo de cero es válido (el servidor avisa) pero uno con tres decimales no', () => {
    expect(erroresDeSaldo({ ...completo(), costoTotal: '0' }, sinLote)).toEqual({});
    expect(erroresDeSaldo({ ...completo(), costoTotal: '1.234' }, sinLote).costoTotal).toBeDefined();
  });

  it('un artículo por lotes pide el código, y el vencimiento si lo maneja', () => {
    expect(Object.keys(erroresDeSaldo(completo(), conLote)).sort()).toEqual(['loteCodigo', 'loteVencimiento']);
    const conCodigo = { ...completo(), loteCodigo: 'L-1' };
    expect(Object.keys(erroresDeSaldo(conCodigo, conLote))).toEqual(['loteVencimiento']);
  });

  it('solo manda el lote y el vencimiento que el artículo maneja', () => {
    const escrito = { ...completo(), loteCodigo: ' L-1 ', loteVencimiento: '2027-01-01' };
    expect(datosDeSaldo(escrito, conLote)).toMatchObject({ loteCodigo: 'L-1', loteVencimiento: '2027-01-01' });
    expect(datosDeSaldo(escrito, { manejaLotes: true, manejaVencimiento: false }).loteVencimiento).toBeNull();
    expect(datosDeSaldo(escrito, sinLote)).toMatchObject({ loteCodigo: null, loteVencimiento: null });
  });

  it('la fecha de la capa vacía viaja como nula y la cantidad sin espacios', () => {
    const datos = datosDeSaldo({ ...completo(), cantidad: ' 10 ' }, sinLote);
    expect(datos.fechaDeCapa).toBeNull();
    expect(datos.cantidad).toBe('10');
  });

  it('al corregir, la unidad base y la capa del propio día quedan en su forma por omisión', () => {
    const saldo = saldoDePrueba({ fechaDeCapa: '2026-01-01', unidadId: 'u1' });
    const edicion = edicionDeSaldo(saldo, 'u1', '2026-01-01');
    expect(edicion).toMatchObject({ abierta: true, id: 'm1', unidadId: null, fechaDeCapa: '' });
  });

  it('al corregir conserva la unidad de empaque y una capa propia', () => {
    const saldo = saldoDePrueba({ fechaDeCapa: '2025-11-05', unidadId: 'caja' });
    expect(edicionDeSaldo(saldo, 'u1', '2026-01-01')).toMatchObject({ unidadId: 'caja', fechaDeCapa: '2025-11-05' });
  });

  it('propone el vencimiento de un lote que ya existe, sin distinguir mayúsculas', () => {
    const lotes = [{ codigo: 'L-1', fechaDeVencimiento: '2027-03-01' }];
    expect(vencimientoDelLote(lotes, ' l-1 ')).toBe('2027-03-01');
    expect(vencimientoDelLote(lotes, 'L-2')).toBeNull();
    expect(vencimientoDelLote(lotes, '')).toBeNull();
  });

  it('quita el vencimiento propuesto cuando el código deja de coincidir (L-1 / L-12)', () => {
    const lotes = [{ codigo: 'L-1', fechaDeVencimiento: '2027-03-01' }];
    let estado = vencimientoPropuesto(lotes, 'L-1', { vencimiento: '', propuesto: '' });
    expect(estado).toEqual({ vencimiento: '2027-03-01', propuesto: '2027-03-01' });
    estado = vencimientoPropuesto(lotes, 'L-12', estado);
    expect(estado).toEqual({ vencimiento: '', propuesto: '' });
  });

  it('no toca el vencimiento que escribió la persona', () => {
    const lotes = [{ codigo: 'L-1', fechaDeVencimiento: '2027-03-01' }];
    const escrito = { vencimiento: '2028-01-01', propuesto: '' };
    expect(vencimientoPropuesto(lotes, 'L-1', escrito)).toEqual(escrito);
    expect(vencimientoPropuesto(lotes, 'L-12', escrito)).toEqual(escrito);
  });

  it('avisa de los bienes de la empresa solo en repuestos y suministros', () => {
    expect(ayudaDeTipo('repuestos')).toMatch(/bienes de la empresa/);
    expect(ayudaDeTipo('suministros')).toMatch(/bienes de la empresa/);
    expect(ayudaDeTipo('mercaderia')).toBeNull();
    expect(ayudaDeTipo(null)).toBeNull();
  });
});

describe('lotePropuesto', () => {
  const articulo = { manejaLotes: true, tipoDeInventario: 'producto_terminado' };

  it('propone «Cosecha anterior» para un producto propio por lotes, con Cultivos', () => {
    expect(lotePropuesto(articulo, true)).toBe('Cosecha anterior');
  });

  it('no propone sin Cultivos, sin lotes, para lo comprado ni sin artículo', () => {
    expect(lotePropuesto(articulo, false)).toBe('');
    expect(lotePropuesto({ ...articulo, manejaLotes: false }, true)).toBe('');
    expect(lotePropuesto({ ...articulo, tipoDeInventario: 'suministros' }, true)).toBe('');
    expect(lotePropuesto(null, true)).toBe('');
  });
});
