import { describe, expect, it } from 'vitest';
import { opcionesDeReferencias } from './opciones-de-caja';

const referencias = [
  { id: 'b', nombre: 'Zona norte', activo: true },
  { id: 'a', nombre: 'Almacén', activo: true },
  { id: 'c', nombre: 'Cerrada', activo: false },
];

describe('opciones de localidades y bodegas para la caja', () => {
  it('ofrece las activas por nombre y «Sin elegir» primero', () => {
    expect(opcionesDeReferencias(referencias, null).map((o) => o.texto)).toEqual([
      'Sin elegir',
      'Almacén',
      'Zona norte',
    ]);
  });

  it('conserva la que ya tenía la caja aunque esté inactiva', () => {
    expect(opcionesDeReferencias(referencias, 'c').map((o) => o.texto)).toContain('Cerrada (inactiva)');
  });
});
