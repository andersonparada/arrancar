import { describe, expect, it } from 'vitest';
import type { DatosRubro, Rubro } from '../../servicios/rubros.api';
import { datosDeRubro, edicionDe, siguienteOrden } from './edicion-de-rubro';

const datos: DatosRubro = {
  nombre: 'Registro de prueba',
  grupo: 'Registro de prueba',
  orden: 7,
  mide: 'ingreso',
  mueveDinero: true,
  pagaIva: true,
  activo: true,
  sentido: null,
  esDePlanilla: false,
};
const rubro: Rubro = { id: 'registro-1', ...datos, sentido: null, esDePlanilla: false };

describe('ventana de rubros', () => {
  it('lo que se abre para editar se manda igual si no se cambia nada', () => {
    expect(datosDeRubro(edicionDe(rubro))).toEqual(datos);
    expect(edicionDe(rubro).id).toBe(rubro.id);
  });

  it('un registro nuevo empieza sin id', () => {
    expect(edicionDe()).toMatchObject({ abierta: true, id: null });
  });

  it('el orden de uno nuevo sigue al mayor, sin pasar de 999', () => {
    expect(siguienteOrden([])).toBe(1);
    expect(siguienteOrden([rubro])).toBe(8);
    expect(siguienteOrden([{ ...rubro, orden: 999 }])).toBe(999);
  });

  it('lo que no se llena se manda como null', () => {
    expect(datosDeRubro(edicionDe())).toMatchObject({ grupo: null });
  });

  it('el sentido y la planilla solo van donde caben', () => {
    const prestamo = { ...edicionDe(rubro), mide: 'solo_dinero' as const, sentido: 'entra' as const };
    expect(datosDeRubro(prestamo)).toMatchObject({ sentido: 'entra', esDePlanilla: false });

    const sueldos = { ...edicionDe(rubro), mide: 'gasto' as const, esDePlanilla: true };
    expect(datosDeRubro(sueldos)).toMatchObject({ sentido: null, esDePlanilla: true });
    expect(datosDeRubro({ ...sueldos, mide: 'compra' })).toMatchObject({ esDePlanilla: false });
  });

  it('al cambiar «mueve dinero» manda el motivo', () => {
    const edicion = { ...edicionDe(rubro), mueveDinero: false, motivo: ' Se usa de bodega ' };

    expect(datosDeRubro(edicion)).toMatchObject({ mueveDinero: false, motivo: 'Se usa de bodega' });
  });
});
