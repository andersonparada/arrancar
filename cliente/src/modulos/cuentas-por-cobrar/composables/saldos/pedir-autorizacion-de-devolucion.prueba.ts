import { describe, expect, it } from 'vitest';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import type { SolicitudDeDevolucion } from '../../servicios/tipos-de-saldos';
import { puedeSerUsted } from '../autoaprobacion';
import { peticionDeDevolucion } from './pedir-autorizacion-de-devolucion';

const solicitud = { clienteId: 'c' } as SolicitudDeDevolucion;
const rechazo = (detalles: object) => new ErrorApi(422, { codigo: 'x', mensaje: 'Necesita otra persona.', detalles });
const base = { accion: 'devolver_saldo_directo', resumen: 'Se van a devolver Q10.00.' };

describe('lo que se pide para autorizar una devolución', () => {
  it('al dueño se le pide su contraseña, con su usuario ya escrito', () => {
    const pedido = peticionDeDevolucion(rechazo({ ...base, puedeElDueno: true }), solicitud, 'rosa');
    expect(pedido).toMatchObject({ propia: 'rosa', detalle: 'Se van a devolver Q10.00.' });
  });

  it('a los demás, otra persona; y al dueño con fecha anterior se le dice por qué no puede solo', () => {
    const pedido = peticionDeDevolucion(rechazo({ ...base, avisoDelDueno: 'Con fecha de hoy.' }), solicitud, 'rosa');
    expect(pedido.propia).toBeUndefined();
    expect(pedido.detalle).toContain('Con fecha de hoy.');
  });

  it('nunca ofrece autorizarse a sí mismo, ni con aprobación del medio', () => {
    for (const accion of ['devolver_saldo_directo', 'devolver_con_aprobacion']) {
      expect(puedeSerUsted(peticionDeDevolucion(rechazo({ ...base, accion }), solicitud, 'rosa').accion)).toBe(false);
    }
  });
});
