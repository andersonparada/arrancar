import { describe, expect, it } from 'vitest';
import type { DatosGrupoDePago, GrupoDePago } from '../../servicios/grupos-de-pago.api';
import { datosDeGrupoDePago, edicionDe } from './edicion-de-grupo-de-pago';

const datos: DatosGrupoDePago = {
  codigo: 'Registro de prueba',
  nombre: 'Registro de prueba',
  periodicidad: 'mensual',
  fechaAncla: '2026-01-15',
  activo: true,
};
const grupoDePago: GrupoDePago = { id: 'registro-1', ...datos };

describe('ventana de grupos de pago', () => {
  it('lo que se abre para editar se manda igual si no se cambia nada', () => {
    expect(datosDeGrupoDePago(edicionDe(grupoDePago))).toEqual(datos);
    expect(edicionDe(grupoDePago).id).toBe(grupoDePago.id);
  });

  it('un registro nuevo empieza sin id', () => {
    expect(edicionDe()).toMatchObject({ abierta: true, id: null });
  });
});
