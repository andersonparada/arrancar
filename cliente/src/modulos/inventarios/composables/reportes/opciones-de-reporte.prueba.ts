import { describe, expect, it } from 'vitest';
import { opcionesDeArticulosDelReporte, opcionesDeBodegasDelReporte } from './opciones-de-reporte';

const bodegas = [
  { id: 'b2', nombre: 'Zona norte', activo: true },
  { id: 'b1', nombre: 'Almacén', activo: false },
];

describe('opcionesDeArticulosDelReporte', () => {
  it('ordena por nombre, muestra el código y marca los inactivos', () => {
    const opciones = opcionesDeArticulosDelReporte([
      { id: 'a2', codigo: 'B-2', nombre: 'Sal', activo: false },
      { id: 'a1', codigo: 'A-1', nombre: 'Maíz', activo: true },
    ]);
    expect(opciones.map((o) => o.texto)).toEqual(['Maíz (A-1)', 'Sal (B-2) — inactivo']);
  });
});

describe('opcionesDeBodegasDelReporte', () => {
  it('el kardex sin alcance total no ofrece «todas» y obliga a elegir bodega', () => {
    const opciones = opcionesDeBodegasDelReporte(bodegas, true, false);
    expect(opciones.map((o) => o.valor)).toEqual(['b1', 'b2']);
  });

  it('el kardex con alcance total ofrece toda la empresa', () => {
    expect(opcionesDeBodegasDelReporte(bodegas, true, true)[0]).toEqual({ valor: null, texto: 'Toda la empresa' });
  });

  it('los demás reportes siempre ofrecen «Todas las bodegas» primero', () => {
    const opciones = opcionesDeBodegasDelReporte(bodegas, false, false);
    expect(opciones[0]).toEqual({ valor: null, texto: 'Todas las bodegas' });
    expect(opciones[1]?.texto).toBe('Almacén (inactiva)');
  });
});
