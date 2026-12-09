import { beforeEach, describe, expect, it } from 'vitest';
import { UnidadDeTrabajoEnMemoria } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { primerDiaAbiertoDesde } from '../../../dominio/primer-dia-abierto.js';
import { PeriodosEnMemoria } from '../../../pruebas/dobles-de-partidas.js';
import { operador } from '../../../pruebas/escenario-de-partidas.soporte.js';
import type { CalendarioParaPreguntas } from '../../puertos/puertos-de-estado-de-la-fecha.js';
import { ResponderEstadoDeLaFecha } from './responder-estado-de-la-fecha.js';

let periodos: PeriodosEnMemoria;
let responder: ResponderEstadoDeLaFecha;

beforeEach(() => {
  periodos = new PeriodosEnMemoria();
  const calendario: CalendarioParaPreguntas = {
    estadoDelMes: async ({ ejercicio, mes }) => periodos.estadoDe(ejercicio, mes),
    primerDiaAbierto: async (fecha) => primerDiaAbiertoDesde(fecha, periodos.cerrados().meses),
  };
  responder = new ResponderEstadoDeLaFecha({ unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(), calendario });
});

describe('contabilidad.estado_de_la_fecha', () => {
  it('un mes que aún no existe está abierto y su primer día abierto es la misma fecha', async () => {
    const estado = await responder.ejecutar(operador, { fecha: '2026-03-10' });

    expect(estado).toEqual({ abierta: true, primerDiaAbierto: '2026-03-10', definitiva: false });
  });

  it('un mes cerrado no está abierto y dice cuál es el primer día que sí', async () => {
    periodos.poner(2026, 3, 'cerrado');

    const estado = await responder.ejecutar(operador, { fecha: '2026-03-10' });

    expect(estado).toEqual({ abierta: false, primerDiaAbierto: '2026-04-01', definitiva: false });
  });

  it('un mes definitivo lo dice', async () => {
    periodos.poner(2026, 3, 'definitivo');
    periodos.poner(2026, 4, 'cerrado');

    const estado = await responder.ejecutar(operador, { fecha: '2026-03-31' });

    expect(estado).toEqual({ abierta: false, primerDiaAbierto: '2026-05-01', definitiva: true });
  });

  it('un mes reabierto vuelve a estar abierto', async () => {
    periodos.poner(2026, 3, 'abierto');

    expect((await responder.ejecutar(operador, { fecha: '2026-03-10' })).abierta).toBe(true);
  });
});
