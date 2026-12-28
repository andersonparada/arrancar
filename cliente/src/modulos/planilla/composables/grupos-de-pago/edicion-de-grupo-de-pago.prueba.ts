import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { DatosGrupoDePago, GrupoDePago } from '../../servicios/grupos-de-pago.api';
import { detallesDeGrupoDePago } from './detalles-de-grupo-de-pago';
import { datosDeGrupoDePago, edicionDe } from './edicion-de-grupo-de-pago';

const datos: DatosGrupoDePago = {
  codigo: 'Registro de prueba',
  nombre: 'Registro de prueba',
  periodicidad: 'mensual',
  diaDeDescanso: 0,
  localidadId: 'localidad-1',
  activo: true,
};
const grupoDePago: GrupoDePago = { id: 'registro-1', fechaAncla: '2024-01-01', diaDeDescanso: 0, ...datos };

describe('ventana de grupos de pago', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('lo que se abre para editar se manda igual si no se cambia nada', () => {
    expect(datosDeGrupoDePago(edicionDe(grupoDePago))).toEqual(datos);
    expect(edicionDe(grupoDePago).id).toBe(grupoDePago.id);
  });

  it('un registro nuevo empieza sin id y sin localidad', () => {
    expect(edicionDe()).toMatchObject({ abierta: true, id: null, localidadId: null });
  });

  it('el grupo con localidad dice cuál; sin ella, que admite todas', () => {
    const nombres = new Map([['localidad-1', 'Finca La Esperanza']]);
    expect(detallesDeGrupoDePago(grupoDePago, nombres).at(-1)).toEqual({
      etiqueta: 'Localidad',
      valor: 'Finca La Esperanza',
    });
    expect(detallesDeGrupoDePago({ ...grupoDePago, localidadId: null }, nombres).at(-1)?.valor).toBe('Todas');
  });

  it('el semanal manda la fecha y no el día; el mensual, al revés', () => {
    const semanal = edicionDe({ ...grupoDePago, periodicidad: 'semanal', fechaAncla: '2026-03-07', diaDeDescanso: 5 });
    expect(datosDeGrupoDePago(semanal)).toMatchObject({ fechaAncla: '2026-03-07' });
    expect(datosDeGrupoDePago(semanal)).not.toHaveProperty('diaDeDescanso');
    expect(datosDeGrupoDePago(edicionDe(grupoDePago))).not.toHaveProperty('fechaAncla');
  });

  it('un grupo nuevo descansa el domingo', () => {
    expect(edicionDe().diaDeDescanso).toBe(0);
  });
});
