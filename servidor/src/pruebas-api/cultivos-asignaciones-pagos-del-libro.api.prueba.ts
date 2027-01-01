/** LC-DP: el egreso que paga una factura de «Compras ya pagadas» no es costo aparte: ya está en la línea de la factura. */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  RUTA_DE_ASIGNACIONES as RUTA,
  RUTA_POR_ASIGNAR,
  armarEscenarioDeAsignaciones,
  cuerpoDeAsignacion,
  nuevoCicloDe,
  propietarioDe,
  registrarEgreso,
  registrarFactura,
  type EscenarioDeAsignaciones,
} from './soporte/escenario-de-asignaciones.js';

const entorno = usarEntornoApi();
let e: EscenarioDeAsignaciones;

beforeAll(async () => {
  e = await armarEscenarioDeAsignaciones(entorno, 'asigpagadas');
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.siembras.cuenta.empresaId });
  const encendida = await entorno.soporte.put('/api/configuracion/libro-de-compras.compras_pagadas.activas', {
    ...{ nivel: 'empresa', valor: true, motivo: 'Prueba' },
  });
  expect(encendida.estado, JSON.stringify(encendida.cuerpo)).toBe(204);
});

describe('un movimiento enlazado como pago de una factura', () => {
  it('no se ofrece en «Por asignar» ni se asigna', async () => {
    const cicloId = await nuevoCicloDe(e);
    const movimientoId = await registrarEgreso(e, '500.00');
    await registrarFactura(e, {
      destino: 'libro-de-compras',
      lineas: [{ conceptoId: e.documentos.conceptoId, total: '500.00' }],
      pago: { situacion: 'pagada', forma: 'banco', movimientoBancarioId: movimientoId },
    });

    const { cuerpo } = await propietarioDe(e).get(RUTA_POR_ASIGNAR);
    const ofrecidos = cuerpo.movimientos.map((m: { movimientoId: string }) => m.movimientoId);
    expect(ofrecidos).not.toContain(movimientoId);
    const respuesta = await propietarioDe(e).post(
      RUTA,
      cuerpoDeAsignacion(e, { origen: 'movimiento_bancario', origenId: movimientoId, cicloId, monto: '400' }),
    );
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(422);
  });
});
