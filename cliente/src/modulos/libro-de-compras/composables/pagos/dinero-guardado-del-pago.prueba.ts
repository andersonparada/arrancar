import { describe, expect, it } from 'vitest';
import type { PagoDeCompra } from '../../servicios/pagos.api';
import {
  efectivoSegunElGuardado,
  opcionesDeOrigen,
  preguntaDeDondeSalio,
  procedenciaDelGuardado,
} from './dinero-guardado-del-pago';
import { datosDelPago, edicionDePagoVacia, pendientesDeLosDatos } from './edicion-de-pago';

const guardado = { lleva: true, conCajas: false, puedeSacar: true };
const conCajas = { ...guardado, conCajas: true };
const sinPermiso = { ...guardado, puedeSacar: false };

describe('el efectivo y el dinero guardado (LC-DP-9)', () => {
  it('avisa que baja solo, y que la devolución entra sola', () => {
    expect(efectivoSegunElGuardado(guardado, {}).ayuda).toContain('No anote otra salida');
    expect(efectivoSegunElGuardado(guardado, { devolucion: true }).ayuda).toBe('Entra solo al dinero guardado.');
  });

  it('sin dinero guardado, o sin saberlo, no dice nada', () => {
    expect(efectivoSegunElGuardado({ ...guardado, lleva: false }, {})).toEqual({});
    expect(efectivoSegunElGuardado(undefined, {})).toEqual({});
  });

  it('sin permiso deshabilita el efectivo y dice qué hacer', () => {
    expect(efectivoSegunElGuardado(sinPermiso, {})).toMatchObject({ deshabilitada: true });
    expect(efectivoSegunElGuardado(sinPermiso, {}).ayuda).toContain('No sé todavía');
    expect(efectivoSegunElGuardado(sinPermiso, { aclarar: true }).ayuda).not.toContain('No sé todavía');
    expect(efectivoSegunElGuardado(sinPermiso, { devolucion: true }).ayuda).toContain('quien lleva el dinero');
  });

  it('con turnos se pregunta de dónde salió, y sin permiso queda la caja', () => {
    expect(preguntaDeDondeSalio(conCajas, 'efectivo')).toBe(true);
    expect(preguntaDeDondeSalio(guardado, 'efectivo')).toBe(false);
    expect(preguntaDeDondeSalio(conCajas, 'banco')).toBe(false);
    expect(efectivoSegunElGuardado({ ...conCajas, puedeSacar: false }, {})).toEqual({});
    const [delGuardado, deLaCaja] = opcionesDeOrigen({ ...conCajas, puedeSacar: false }, {});
    expect(delGuardado).toMatchObject({ valor: 'guardado', deshabilitada: true });
    expect(deLaCaja).toMatchObject({ valor: 'turno' });
    expect(deLaCaja!.deshabilitada).toBeUndefined();
  });

  it('no deja guardar sin contestar de dónde salió y manda la respuesta', () => {
    const edicion = edicionDePagoVacia({ forma: 'efectivo' });
    const pendientes = pendientesDeLosDatos(edicion, { conBancos: false, guardado: conCajas });

    expect(pendientes).toEqual(['decir de dónde salió el efectivo']);
    expect(datosDelPago({ ...edicion, origenDelEfectivo: 'turno' }).origenDelEfectivo).toBe('turno');
    expect(datosDelPago({ ...edicion, forma: 'banco', origenDelEfectivo: 'turno' })).not.toHaveProperty(
      'origenDelEfectivo',
    );
  });

  it('dice de dónde salió el dinero de un pago ya anotado', () => {
    const pago = { sentido: 'pago', conDineroGuardado: true, conMovimientoGuardado: true } as PagoDeCompra;

    expect(procedenciaDelGuardado(pago)).toBe('Salió del dinero guardado');
    expect(procedenciaDelGuardado({ ...pago, sentido: 'devolucion' })).toBe('Entró al dinero guardado');
    expect(procedenciaDelGuardado({ ...pago, conMovimientoGuardado: false })).toContain('a mano');
    expect(procedenciaDelGuardado({ ...pago, conDineroGuardado: false, conMovimientoGuardado: false })).toBeNull();
  });
});
