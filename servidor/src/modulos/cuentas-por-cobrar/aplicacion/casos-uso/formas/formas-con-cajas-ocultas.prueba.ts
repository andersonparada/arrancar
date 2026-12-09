import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { AuditoriaEnMemoria, operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { FormasEnMemoria, ReferenciasDeFormaEnMemoria } from '../../../pruebas/dobles-de-formas.js';
import { NumeracionesEnMemoria } from '../../../pruebas/dobles-de-numeraciones.js';
import type { SolicitudDeFormaNueva } from '../../dto/forma-de-venta.dto.js';
import { AccesoDenegado } from '../../../../core/compartido/aplicacion/errores.js';
import { CajaNoEncontrada } from '../../errores-de-numeracion.js';
import { ActualizarForma } from './actualizar-forma.js';
import { CrearForma } from './crear-forma.js';
import { guardiaDePrueba } from '../../funciones/dobles-de-funciones.soporte.js';

const operador = operadorDePrueba();
const CAJA_A = randomUUID();
const CAJA_B = randomUUID();
const PERMISO = { puedeConfigurarControl: true };

function armar() {
  const numeraciones = new NumeracionesEnMemoria();
  const formas = new FormasEnMemoria(numeraciones);
  const referencias = new ReferenciasDeFormaEnMemoria();
  referencias.cajas.add(CAJA_A).add(CAJA_B);
  const dependencias = {
    guardia: guardiaDePrueba(),
    repositorio: formas,
    consultas: formas,
    referencias,
    numeraciones,
    consultasDeNumeraciones: numeraciones,
    auditoria: new AuditoriaEnMemoria(),
  };
  return { referencias, crear: new CrearForma(dependencias), actualizar: new ActualizarForma(dependencias) };
}

const solicitud = (cambios: Partial<SolicitudDeFormaNueva>): SolicitudDeFormaNueva => ({
  nombre: 'Mostrador',
  activa: true,
  tituloDelComprobante: 'Comprobante de venta',
  plantilla: 'ticket_80',
  admiteCredito: false,
  aplicaATodasLasCajas: false,
  aplicaATodosLosUsuarios: true,
  cajas: [
    { cajaId: CAJA_A, predeterminada: false },
    { cajaId: CAJA_B, predeterminada: true },
  ],
  usuarios: [],
  prefijo: 'cv',
  ...cambios,
});

/** Una forma en las cajas A y B, y un usuario que solo ve la caja A. */
async function formaConUnaCajaOculta() {
  const casos = armar();
  const forma = await casos.crear.ejecutar(operador, { solicitud: solicitud({}), ...PERMISO });
  casos.referencias.cajas.delete(CAJA_B);
  return { ...casos, forma };
}

describe('cambiar una forma sin ver todas sus cajas', () => {
  it('lo que no ve se conserva aunque no llegue, y se puede renombrar', async () => {
    const { actualizar, forma } = await formaConUnaCajaOculta();
    const cambio = solicitud({ nombre: 'Barra', cajas: [{ cajaId: CAJA_A, predeterminada: false }] });

    const actual = await actualizar.ejecutar(operador, { formaId: forma.id, solicitud: cambio, ...PERMISO });

    expect(actual.nombre).toBe('Barra');
    expect(actual.cajas).toContainEqual({ cajaId: CAJA_B, predeterminada: true });
  });

  it('puede reenviar la caja oculta sin cambios', async () => {
    const { actualizar, forma } = await formaConUnaCajaOculta();

    const actual = await actualizar.ejecutar(operador, {
      formaId: forma.id,
      solicitud: solicitud({ nombre: 'Barra' }),
      ...PERMISO,
    });

    expect(actual.cajas).toHaveLength(2);
  });

  it('no puede cambiar la predeterminada de una caja que no ve', async () => {
    const { actualizar, forma } = await formaConUnaCajaOculta();
    const cambio = solicitud({
      cajas: [
        { cajaId: CAJA_A, predeterminada: false },
        { cajaId: CAJA_B, predeterminada: false },
      ],
    });

    const intento = actualizar.ejecutar(operador, { formaId: forma.id, solicitud: cambio, ...PERMISO });

    await expect(intento).rejects.toThrow(CajaNoEncontrada);
  });

  it('no puede ponerla en una caja que no ve', async () => {
    const { actualizar, crear, referencias } = armar();
    const soloA = solicitud({ cajas: [{ cajaId: CAJA_A, predeterminada: false }] });
    const forma = await crear.ejecutar(operador, { solicitud: soloA, ...PERMISO });
    referencias.cajas.delete(CAJA_B);

    const intento = actualizar.ejecutar(operador, { formaId: forma.id, solicitud: solicitud({}), ...PERMISO });

    await expect(intento).rejects.toThrow(CajaNoEncontrada);
  });

  it('sin ver todas las cajas no puede poner «todas las cajas» a una forma de una sola', async () => {
    const { actualizar, forma } = await formaConUnaCajaOculta();
    const cambio = solicitud({ aplicaATodasLasCajas: true, cajas: [{ cajaId: CAJA_A, predeterminada: false }] });

    const intento = actualizar.ejecutar(operador, { formaId: forma.id, solicitud: cambio, ...PERMISO });

    await expect(intento).rejects.toThrow(AccesoDenegado);
  });

  it('sin ver todas las cajas no puede quitar «todas las cajas» a una forma', async () => {
    const { actualizar, crear } = armar();
    const general = solicitud({ aplicaATodasLasCajas: true, cajas: [] });
    const forma = await crear.ejecutar(operador, { solicitud: general, ...PERMISO });
    const cambio = solicitud({ aplicaATodasLasCajas: false, cajas: [{ cajaId: CAJA_A, predeterminada: false }] });

    const intento = actualizar.ejecutar(operador, { formaId: forma.id, solicitud: cambio, ...PERMISO });

    await expect(intento).rejects.toThrow(AccesoDenegado);
  });

  it('viendo todas las cajas sí puede cambiar «todas las cajas»', async () => {
    const { actualizar, forma } = await formaConUnaCajaOculta();
    const jefe = operadorDePrueba({ recursosAlcanceTotal: ['cuentas-por-cobrar.cajas'] });
    const cambio = solicitud({ aplicaATodasLasCajas: true, cajas: [] });

    const actual = await actualizar.ejecutar(jefe, { formaId: forma.id, solicitud: cambio, ...PERMISO });

    expect(actual.aplicaATodasLasCajas).toBe(true);
  });
});
