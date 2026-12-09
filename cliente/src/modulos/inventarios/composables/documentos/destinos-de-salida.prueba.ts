import { describe, expect, it } from 'vitest';
import type { ActivoParaElegir } from '../../servicios/activos-fijos.api';
import {
  esDestinoDeActivoFijo,
  llevaConceptoDeGasto,
  opcionesDeActivos,
  opcionesDeDestino,
} from './destinos-de-salida';

const activo = (cambios: Partial<ActivoParaElegir>): ActivoParaElegir => ({
  id: 'a1',
  codigo: 'AF-0001',
  descripcion: 'Bodega nueva',
  tipoDeRegistro: 'activo',
  estado: 'en_construccion',
  ...cambios,
});

describe('destinos de la salida', () => {
  it('sin Activos fijos solo se ofrece el destino de siempre', () => {
    expect(opcionesDeDestino({ conLibroDeCompras: true, conActivosFijos: false }).map((o) => o.valor)).toEqual([
      'gasto',
    ]);
    expect(opcionesDeDestino({ conLibroDeCompras: false, conActivosFijos: false }).map((o) => o.valor)).toEqual([
      'consumo_interno',
    ]);
  });

  it('con Activos fijos suma obra o uso propio y, con el libro, el mantenimiento', () => {
    const conLibro = opcionesDeDestino({ conLibroDeCompras: true, conActivosFijos: true });
    const sinLibro = opcionesDeDestino({ conLibroDeCompras: false, conActivosFijos: true });

    expect(conLibro.map((o) => o.valor)).toEqual(['gasto', 'obra_de_activo_fijo', 'mantenimiento_de_activo_fijo']);
    expect(conLibro[1]!.texto).toBe('Obra o uso propio (activo en construcción)');
    expect(sinLibro.map((o) => o.valor)).toEqual(['consumo_interno', 'obra_de_activo_fijo']);
  });

  it('reconoce los destinos de activo fijo y los que llevan concepto de gasto', () => {
    expect(esDestinoDeActivoFijo('obra_de_activo_fijo')).toBe(true);
    expect(esDestinoDeActivoFijo('gasto')).toBe(false);
    expect(llevaConceptoDeGasto('mantenimiento_de_activo_fijo')).toBe(true);
    expect(llevaConceptoDeGasto('obra_de_activo_fijo')).toBe(false);
  });
});

describe('activos que sirven al destino', () => {
  const activos = [
    activo({ id: 'obra', codigo: 'AF-0002' }),
    activo({ id: 'en-uso', codigo: 'AF-0003', estado: 'en_uso' }),
    activo({ id: 'baja', codigo: 'AF-0004', estado: 'dado_de_baja' }),
    activo({ id: 'control', codigo: 'AF-0005', estado: 'en_uso', tipoDeRegistro: 'bien_de_control' }),
  ];

  it('a obra o uso propio, solo los del balance en construcción', () => {
    const opciones = opcionesDeActivos(activos, 'obra_de_activo_fijo');

    expect(opciones.map((o) => o.valor)).toEqual([null, 'obra']);
  });

  it('a mantenimiento, todos menos los dados de baja', () => {
    const opciones = opcionesDeActivos(activos, 'mantenimiento_de_activo_fijo');

    expect(opciones.map((o) => o.valor)).toEqual([null, 'obra', 'en-uso', 'control']);
    expect(opciones[1]!.texto).toBe('AF-0002 · Bodega nueva');
  });
});
