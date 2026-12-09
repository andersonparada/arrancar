import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Aplicacion } from '../../servicios/aplicaciones.api';
import {
  insumosEnUnaLinea,
  numeroDeAplicacion,
  resumenDeAnulacionDeAplicacion,
  resumenDeAplicacion,
} from './detalles-de-aplicacion';

const aplicacion = (cambios: Partial<Aplicacion> = {}): Aplicacion => ({
  id: 'a',
  anio: 2026,
  numero: 3,
  cicloId: 'c',
  cicloCodigo: 'MIL-1',
  localidadId: 'l',
  laborId: null,
  parcelaId: null,
  parcelaCodigo: null,
  fecha: '2026-12-10',
  bodegaId: 'b',
  bodegaNombre: 'Bodega central',
  rubroNombre: 'Agroquímicos',
  costoTotal: '125.50',
  aplicador: null,
  responsableTecnico: null,
  areaTratadaM2: null,
  carenciaHasta: null,
  observaciones: null,
  estado: 'vigente',
  motivoDeAnulacion: null,
  renglones: [
    {
      id: 'r1',
      articuloId: 'x',
      articuloCodigo: 'X',
      articuloNombre: 'Urea',
      loteId: null,
      cantidad: '2.5',
      costo: '100.00',
      dosisPorHectarea: null,
      diasDeCarencia: null,
    },
  ],
  avisos: [],
  ...cambios,
});

describe('detalles de una aplicación', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('el número lleva el año', () => {
    expect(numeroDeAplicacion(aplicacion())).toBe('2026-3');
  });

  it('los insumos van en una línea', () => {
    expect(insumosEnUnaLinea(aplicacion().renglones)).toContain('Urea');
  });

  it('muestra la carencia y el costo solo si llegaron', () => {
    const con = resumenDeAplicacion(aplicacion({ carenciaHasta: '2027-01-14' })).map(({ etiqueta }) => etiqueta);
    expect(con).toContain('No cosechar antes del');
    expect(con).toContain('Costo');
    const sin = resumenDeAplicacion(aplicacion({ costoTotal: null })).map(({ etiqueta }) => etiqueta);
    expect(sin).not.toContain('Costo');
  });

  it('anular dice que los insumos vuelven a la bodega y cuánto se revierte', () => {
    const texto = resumenDeAnulacionDeAplicacion(aplicacion());
    expect(texto).toContain('vuelven a la bodega Bodega central');
    expect(texto).toContain('se revierte su costo');
    expect(resumenDeAnulacionDeAplicacion(aplicacion({ costoTotal: null }))).not.toContain('revierte');
  });
});
