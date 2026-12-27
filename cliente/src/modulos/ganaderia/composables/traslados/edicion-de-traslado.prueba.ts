import { describe, expect, it } from 'vitest';
import {
  cantidadQueSeMueve,
  datosDeTraslado,
  edicionDeTrasladoNuevo,
  fincaDeOrigen,
  queFalta,
  resumenDelTraslado,
  saleDeLaFinca,
  type EdicionDeTraslado,
  type LoteParaMover,
} from './edicion-de-traslado';
import type { AnimalElegible } from './seleccion-de-animales';

const animal = (id: string, localidadId = 'finca-1'): AnimalElegible => ({
  id,
  arete: id,
  nombre: null,
  categoria: 'vaca',
  localidadId,
  localidadNombre: 'Finca',
  parcelaNombre: null,
  loteId: null,
  loteNombre: null,
});
const lotes: LoteParaMover[] = [{ id: 'lote-1', nombre: 'Levante 1', localidadId: 'finca-1', cabezas: 12 }];
const base = (extra: Partial<EdicionDeTraslado> = {}): EdicionDeTraslado => ({
  ...edicionDeTrasladoNuevo('2026-12-09'),
  ...extra,
});

describe('mover animales', () => {
  it('manda los animales sueltos o el lote, nunca los dos', () => {
    const sueltos = datosDeTraslado(base({ animales: [animal('a1'), animal('a2')], localidadDeDestinoId: 'f2' }), true);
    expect(sueltos).toMatchObject({ animalIds: ['a1', 'a2'], loteId: null, localidadDeDestinoId: 'f2' });
    const lote = datosDeTraslado(base({ queSeMueve: 'lote', loteId: 'lote-1', animales: [animal('a1')] }), false);
    expect(lote).toMatchObject({ animalIds: null, loteId: 'lote-1' });
  });

  it('lo vacío se manda como null y la guía solo si cruza de finca', () => {
    const edicion = base({ guiaDeMovilizacion: 'G-1', placa: ' P-123 ', localidadDeDestinoId: 'f2' });
    expect(datosDeTraslado(edicion, true)).toMatchObject({
      guiaDeMovilizacion: 'G-1',
      placa: 'P-123',
      transportista: null,
      observaciones: null,
    });
    expect(datosDeTraslado(edicion, false)).toMatchObject({ guiaDeMovilizacion: null, placa: null });
  });

  it('la finca de origen sale del lote o de los animales, y es nula si son de varias', () => {
    expect(fincaDeOrigen(base({ queSeMueve: 'lote', loteId: 'lote-1' }), lotes)).toBe('finca-1');
    expect(fincaDeOrigen(base({ animales: [animal('a1', 'f9')] }), lotes)).toBe('f9');
    expect(fincaDeOrigen(base({ animales: [animal('a1'), animal('a2', 'f9')] }), lotes)).toBeNull();
    expect(fincaDeOrigen(base(), lotes)).toBeNull();
  });

  it('cruza de finca solo si se conocen las dos y son distintas', () => {
    expect(saleDeLaFinca('a', 'b')).toBe(true);
    expect(saleDeLaFinca('a', 'a')).toBe(false);
    expect(saleDeLaFinca(null, 'a')).toBe(false);
  });

  it('cuenta los animales elegidos o las cabezas del lote', () => {
    expect(cantidadQueSeMueve(base({ animales: [animal('a1')] }), lotes)).toBe(1);
    expect(cantidadQueSeMueve(base({ queSeMueve: 'lote', loteId: 'lote-1' }), lotes)).toBe(12);
  });

  it('dice qué falta, en el orden en que se corrige', () => {
    expect(queFalta(base(), lotes)).toBe('Marque al menos un animal.');
    expect(queFalta(base({ queSeMueve: 'lote' }), lotes)).toBe('Elija el lote que se mueve.');
    expect(queFalta(base({ animales: [animal('a1')] }), lotes)).toBe('Elija la finca de destino.');
    expect(queFalta(base({ animales: [animal('a1'), animal('a2', 'f9')], localidadDeDestinoId: 'f2' }), lotes)).toMatch(
      /fincas distintas/,
    );
    expect(queFalta(base({ animales: [animal('a1')], localidadDeDestinoId: 'f2' }), lotes)).toBeNull();
  });

  it('el resumen dice qué, de dónde, a dónde y desde cuándo', () => {
    const nombres = { origen: 'La Loma', destino: 'El Río', potrero: 'P-3', lote: 'Levante 1', fecha: '09/12/2026' };
    const resumen = resumenDelTraslado(12, nombres, true);
    expect(resumen).toContain('el lote «Levante 1» (12 animales) de «La Loma» a «El Río», potrero «P-3»');
    expect(resumen).toContain('guía de movilización');
    expect(resumenDelTraslado(1, { ...nombres, lote: null, potrero: null }, false)).toBe(
      'Se moverá 1 animal de «La Loma» a «El Río», desde el 09/12/2026.',
    );
    expect(resumenDelTraslado(2, { ...nombres, lote: null }, true)).toContain('Se moverán 2 animales');
    expect(resumenDelTraslado(2, { ...nombres, lote: null }, true)).toContain('Salen de una finca a otra');
  });

  it('si la empresa lo pide, falta el potrero de destino', () => {
    const edicion = base({ animales: [animal('a1')], localidadDeDestinoId: 'f2' });
    expect(queFalta(edicion, lotes, true)).toBe('Elija el potrero de destino.');
    expect(queFalta({ ...edicion, parcelaDeDestinoId: 'p1' }, lotes, true)).toBeNull();
    expect(queFalta(edicion, lotes)).toBeNull();
  });
});
