import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { BoletaDeTraslado } from '../../servicios/traslados.api';
import {
  detalleDeRenglon,
  sePuedeAnular,
  sePuedeRecibir,
  textoDeRecepcion,
  tituloDeLaBoleta,
} from './boleta-de-traslado';

const boleta = (cambios: Partial<BoletaDeTraslado> = {}): BoletaDeTraslado => ({
  documentoId: 'd',
  numero: 12,
  fecha: '2026-11-20',
  estado: 'en_transito',
  origen: 'Principal',
  destino: 'Zona norte',
  entregadoPor: 'Ana López',
  entregadoA: null,
  recibidoPor: null,
  fechaDeRecepcion: null,
  observaciones: null,
  renglones: [],
  ...cambios,
});

beforeEach(() => setActivePinia(createPinia()));

describe('boleta de traslado', () => {
  it('el título lleva el número', () => {
    expect(tituloDeLaBoleta(boleta())).toBe('Boleta de traslado n.º 12');
  });

  it('solo se recibe lo que está en tránsito; se anula todo menos lo anulado', () => {
    expect(sePuedeRecibir(boleta())).toBe(true);
    expect(sePuedeRecibir(boleta({ estado: 'recibido' }))).toBe(false);
    expect(sePuedeAnular(boleta({ estado: 'recibido' }))).toBe(true);
    expect(sePuedeAnular(boleta({ estado: 'anulado' }))).toBe(false);
  });

  it('la recepción dice si está pendiente o quién la hizo', () => {
    expect(textoDeRecepcion(boleta())).toBe('Pendiente de recibir');
    expect(textoDeRecepcion(boleta({ estado: 'anulado' }))).toContain('anulado');
    const recibida = boleta({ estado: 'recibido', recibidoPor: 'Luis Pérez', fechaDeRecepcion: '2026-11-21' });
    expect(textoDeRecepcion(recibida)).toContain('Luis Pérez');
  });

  it('el renglón muestra el lote y cómo se escribió la cantidad', () => {
    const renglon = {
      articuloCodigo: 'A1',
      articuloNombre: 'Alimento',
      loteCodigo: 'L-9',
      cantidad: '50.0000',
      unidadBaseNombre: 'libra',
      cantidadEscrita: '2.0000',
      unidadEscritaSimbolo: 'qq',
    };
    expect(detalleDeRenglon({ ...renglon, loteCodigo: null, cantidadEscrita: null })).toBe('');
    expect(detalleDeRenglon(renglon)).toBe('Lote L-9 · escrito como 2.0000 qq');
  });
});
