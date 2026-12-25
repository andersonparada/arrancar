import { describe, expect, it } from 'vitest';
import type { DatosCultivo, Cultivo } from '../../servicios/cultivos.api';
import { ayudaDeTratamiento, datosDeCultivo, edicionDe, llevaTiemposDePlanta } from './edicion-de-cultivo';

const datos: DatosCultivo = {
  nombre: 'Registro de prueba',
  clase: 'permanente',
  nombreCientifico: 'Registro de prueba',
  tratamientoDeSiembra: 'plantacion',
  diasDeCiclo: 7,
  mesesDeFormacion: 7,
  diasAPrimeraCosecha: 7,
  vidaProductivaMeses: 7,
  unidadDeRendimiento: 'Registro de prueba',
  rendimientoEsperado: '12.50',
  activo: true,
};
const cultivo: Cultivo = { id: 'registro-1', clasesDeCiclo: ['formacion', 'campana'], ...datos };

describe('ventana de cultivos', () => {
  it('lo que se abre para editar se manda igual si no se cambia nada', () => {
    expect(datosDeCultivo(edicionDe(cultivo))).toEqual(datos);
    expect(edicionDe(cultivo).id).toBe(cultivo.id);
  });

  it('un registro nuevo empieza sin id', () => {
    expect(edicionDe()).toMatchObject({ abierta: true, id: null });
  });

  it('lo que no se llena se manda como null', () => {
    expect(datosDeCultivo(edicionDe())).toMatchObject({
      nombreCientifico: null,
      tratamientoDeSiembra: null,
      diasDeCiclo: null,
      mesesDeFormacion: null,
      diasAPrimeraCosecha: null,
      vidaProductivaMeses: null,
      unidadDeRendimiento: null,
      rendimientoEsperado: null,
    });
  });
});

describe('ayuda del tratamiento de la siembra', () => {
  it('cada tratamiento explica qué hace el sistema con el costo', () => {
    expect(ayudaDeTratamiento('plantacion')).toContain('activo fijo');
    expect(ayudaDeTratamiento('ciclo_productivo')).toContain('sin activo fijo');
  });

  it('sin tratamiento elegido invita a elegir', () => {
    expect(ayudaDeTratamiento(null)).toContain('se usa Plantación');
  });
});

describe('cultivo anual', () => {
  it('no manda tratamiento ni tiempos de plantas que duran aunque queden en la ventana', () => {
    const edicion = {
      ...edicionDe(),
      nombre: 'Tabaco',
      clase: 'anual' as const,
      tratamientoDeSiembra: 'plantacion' as const,
      mesesDeFormacion: '12',
      diasAPrimeraCosecha: '90',
      vidaProductivaMeses: '60',
      diasDeCiclo: '120',
    };
    const datos = datosDeCultivo(edicion);
    expect(datos).toMatchObject({
      tratamientoDeSiembra: null,
      mesesDeFormacion: null,
      diasAPrimeraCosecha: null,
      vidaProductivaMeses: null,
      diasDeCiclo: 120,
    });
    expect(llevaTiemposDePlanta(edicion)).toBe(false);
  });

  it('el permanente conserva su tratamiento y tiempos', () => {
    const datos = datosDeCultivo({
      ...edicionDe(),
      nombre: 'Café',
      clase: 'permanente',
      tratamientoDeSiembra: 'plantacion',
      mesesDeFormacion: '36',
    });
    expect(datos).toMatchObject({ tratamientoDeSiembra: 'plantacion', mesesDeFormacion: 36 });
  });
});
