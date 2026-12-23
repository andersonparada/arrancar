import { describe, expect, it } from 'vitest';
import { operador } from '../../../pruebas/escenario-de-partidas.soporte.js';
import { eventoRegistrado } from '../../../pruebas/escenario-de-hechos.soporte.js';
import { ReglaDeCicloCerrado } from '../../../dominio/hechos/reglas/cultivos-ciclo-cerrado.js';
import type { ContextoDeReglas } from '../../../dominio/hechos/plan-de-hecho.js';
import { CompletadorDeCierre } from './completador-de-cierre.js';

const cierre = {
  ...{ empresaId: 'e', localidadId: 'loc-1', cicloId: 'ciclo-1', cultivoId: 'maiz', claseDeCiclo: 'anual' },
  ...{ fecha: '2026-05-10', cierreId: 'cierre-1', diferenciaCentavos: 10_000, ajustadoCentavos: 10_000 },
  ...{ absorbidoCentavos: 7_000, aResultadosCentavos: 2_000, deterioroCentavos: 1_000 },
  documentosDeInventarioIds: ['adicional'],
};

const reparto = {
  ...{ documentoId: 'adicional', movimientoDeEntradaId: 'entrada-1', tipoDeInventario: 'producto_terminado' },
  ...{ tipoDeLaEntrada: 'producto_terminado', absorbidoCentavos: 7_000, aResultadosCentavos: 2_000 },
  ...{ porSalida: [], sinSalidaCentavos: 2_000 },
};

/** El mes de mayo cerrado o no; lo demás abierto. */
const completador = (mesCerrado: boolean) =>
  new CompletadorDeCierre({
    calendario: {
      primerDiaAbierto: async (fecha) => (mesCerrado ? '2026-06-01' : fecha),
      ejerciciosCerrados: async () => new Set(),
    },
    repartos: { deDocumentos: async () => [reparto] },
  });

const planDe = async (mesCerrado: boolean) =>
  new ReglaDeCicloCerrado().planear(
    await completador(mesCerrado).completar(operador, eventoRegistrado('cultivos.ciclo_cerrado', cierre)),
    {} as ContextoDeReglas,
  );

describe('CompletadorDeCierre (CU-CT-c §10)', () => {
  it('con el mes abierto, el cierre anterior sigue esperando a que se reabra y se vuelva a cerrar', async () => {
    await expect(planDe(false)).resolves.toMatchObject({
      tipo: 'en_espera',
      codigo: 'cierre_pendiente_de_inventarios',
    });
  });

  it('con el mes cerrado, la partida completa sale del reparto de Inventarios y cuadra', async () => {
    const plan = await planDe(true);

    const lineas = plan.tipo === 'partida' ? plan.partida.lineas : [];
    const suma = (lado: 'debe' | 'haber') => lineas.reduce((total, linea) => total + (linea[lado] ?? 0), 0);
    expect(plan.tipo).toBe('partida');
    expect([suma('debe'), suma('haber')]).toEqual([10_000, 10_000]);
  });
});
