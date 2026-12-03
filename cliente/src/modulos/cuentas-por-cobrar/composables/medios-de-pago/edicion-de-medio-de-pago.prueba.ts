import { describe, expect, it } from 'vitest';
import type { DatosMedioDePago, MedioDePago } from '../../servicios/medios-de-pago.api';
import { datosDeMedioDePago, edicionDe } from './edicion-de-medio-de-pago';

const datos: DatosMedioDePago = {
  nombre: 'Depósito en cuenta',
  esEfectivo: false,
  pideReferencia: true,
  activo: true,
};
const medioDePago: MedioDePago = { id: 'registro-1', claveDeSistema: null, ...datos };

describe('ventana de medios de pago', () => {
  it('lo que se abre para editar se manda igual si no se cambia nada', () => {
    expect(datosDeMedioDePago(edicionDe(medioDePago))).toEqual(datos);
    expect(edicionDe(medioDePago).id).toBe(medioDePago.id);
  });

  it('un registro nuevo empieza sin id y no es de sistema', () => {
    expect(edicionDe()).toMatchObject({ abierta: true, id: null, esDeSistema: false });
  });

  it('un medio de sistema se reconoce por su clave', () => {
    expect(edicionDe({ ...medioDePago, claveDeSistema: 'efectivo' }).esDeSistema).toBe(true);
    expect(edicionDe(medioDePago).esDeSistema).toBe(false);
  });
});
