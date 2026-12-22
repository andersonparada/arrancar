import { describe, expect, it } from 'vitest';
import { armarCierres, conCosecha, operadorDeCierres as operador } from '../../../pruebas/armar-cierres.soporte.js';
import type { AjusteDevuelto } from '../../puertos/devoluciones-de-variacion.js';
import { CerrarCiclo } from './cerrar-ciclo.js';
import { ReabrirCiclo } from './reabrir-ciclo.js';

/** Lo que Inventarios y la base responderían al devolver un ajuste de Q2.50 al ciclo. */
function devuelto(cicloId: string, fecha: string): AjusteDevuelto {
  return {
    ...{ ajusteId: 'nuevo', divisionId: 'division', tratamiento: 'desde_variacion', articuloId: 'urea' },
    ...{ cicloDeOrigenId: 'origen', cultivoDeOrigenId: 'maiz', claseDeOrigen: 'anual' },
    ...{ cicloNuevoId: cicloId, cultivoNuevoId: 'maiz', claseNueva: 'anual', destinoNuevoId: null },
    ...{ localidadId: 'localidad', fecha, montoCentavos: 250 },
  };
}

async function reabrirConDevolucion(verCostos: boolean) {
  const a = armarCierres();
  conCosecha(a);
  const cicloId = a.ciclo.id.valor;
  const pedidas: string[] = [];
  await new CerrarCiclo(a.dependencias).ejecutar(operador, { cicloId, solicitud: {}, vista: { verCostos: true } });
  a.dependencias.devoluciones = {
    pendientesDe: async () => [{ ajusteId: 'viejo', fecha: '2026-11-03' }],
    devolver: async (_ajusteId, fecha) => {
      pedidas.push(fecha);
      return [devuelto(cicloId, fecha)];
    },
  };
  // Noviembre ya cerró; el mes del cierre sigue abierto.
  a.dependencias.fechas = {
    primerDiaAbierto: async (_o, fecha) => (fecha === '2026-11-03' ? '2026-12-01' : null),
  };
  const vista = { verCostos };
  const respuesta = await new ReabrirCiclo(a.dependencias).ejecutar(operador, { cicloId, motivo: 'Corregir', vista });
  return { a, pedidas, respuesta };
}

describe('lo que vuelve de la variación al reabrir', () => {
  it('con el período cerrado va al primer día abierto, se anuncia antes de la reapertura y queda en la auditoría', async () => {
    const { a, pedidas, respuesta } = await reabrirConDevolucion(true);

    expect(pedidas).toEqual(['2026-12-01']);
    expect(a.publicador.nombres().slice(-2)).toEqual([
      'cultivos.ajuste_de_division_desde_variacion',
      'cultivos.ciclo_reabierto',
    ]);
    expect(a.auditoria.entradas.at(-1)?.anterior).toMatchObject({ variacionDevuelta: [{ ajusteId: 'nuevo' }] });
    expect(respuesta.avisos).toMatchObject([{ codigo: 'variacion_devuelta_al_ciclo' }]);
    expect(respuesta.avisos[0]?.mensaje).toContain('(Q 2.50)');
  });

  it('sin permiso de ver costos el aviso no dice el monto', async () => {
    const { respuesta } = await reabrirConDevolucion(false);

    expect(respuesta.avisos[0]?.mensaje).not.toContain('Q ');
  });
});
