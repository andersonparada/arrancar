import { describe, expect, it } from 'vitest';
import type { Caja } from '../../servicios/cajas.api';
import { datosDeCaja, edicionDe, mensajeDeEliminacion } from './edicion-de-caja';

const caja: Caja = {
  id: 'c1',
  nombre: 'Caja 1',
  clase: 'con_turno',
  localidadId: 'l1',
  localidadNombre: 'Tienda',
  bodegaId: null,
  bodegaNombre: null,
  activa: false,
};

describe('edición de caja', () => {
  it('abre vacía y activa si es nueva', () => {
    expect(edicionDe()).toEqual({
      id: null,
      nombre: '',
      localidadId: null,
      bodegaId: null,
      activa: true,
      directa: false,
    });
  });

  it('abre con los datos de la caja y manda solo lo que el servidor espera', () => {
    const edicion = edicionDe(caja);
    expect(edicion.id).toBe('c1');
    expect(datosDeCaja(edicion)).toEqual({ nombre: 'Caja 1', localidadId: 'l1', bodegaId: null, activa: false });
  });

  it('marca la caja directa sin mandarlo al servidor', () => {
    const edicion = edicionDe({ ...caja, clase: 'directa' });
    expect(edicion.directa).toBe(true);
    expect(datosDeCaja(edicion)).not.toHaveProperty('directa');
  });

  it('explica qué pasa al eliminar', () => {
    expect(mensajeDeEliminacion('Caja 1')).toContain('«Caja 1»');
  });
});
