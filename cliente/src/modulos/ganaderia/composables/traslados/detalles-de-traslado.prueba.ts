import { describe, expect, it } from 'vitest';
import type { Traslado } from '../../servicios/traslados.api';
import { numeroDeTraslado, rutaDelTraslado } from './detalles-de-traslado';

const traslado: Traslado = {
  id: 't-1',
  numero: 3,
  anioDeNumero: 2026,
  fecha: '2026-12-09',
  localidadDeOrigenId: 'f-1',
  localidadDeOrigenNombre: 'La Loma',
  localidadDeDestinoId: 'f-2',
  localidadDeDestinoNombre: 'El Río',
  parcelaDeDestinoId: null,
  parcelaDeDestinoNombre: null,
  loteId: null,
  loteNombre: null,
  clase: 'entre_fincas',
  guiaDeMovilizacion: null,
  fechaDeLaGuia: null,
  transportista: null,
  placa: null,
  cabezas: 4,
  estado: 'vigente',
  anuladoEn: null,
  motivoDeAnulacion: null,
  observaciones: null,
};

describe('traslados', () => {
  it('el número lleva su año', () => {
    expect(numeroDeTraslado(traslado)).toBe('3/2026');
  });

  it('la ruta dice de dónde a dónde, con el potrero si lo hay', () => {
    expect(rutaDelTraslado(traslado)).toBe('La Loma → El Río');
    expect(rutaDelTraslado({ ...traslado, parcelaDeDestinoNombre: 'P-3' })).toBe('La Loma → El Río, potrero P-3');
  });

  it('una finca que el operador no ve se nombra sin revelar nada', () => {
    expect(rutaDelTraslado({ ...traslado, localidadDeOrigenNombre: null })).toBe('Otra finca → El Río');
  });
});
