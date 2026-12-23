/**
 * CU-CT-c §9.1 y casos 1 a 3 de §17: el flete, la rebaja y su anulación sobre insumos ya aplicados, hasta las
 * cuentas, con la base real.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { armarRecalculosContables } from './soporte/escenario-de-recalculos-contables.js';

const entorno = usarEntornoApi();
let e: Awaited<ReturnType<typeof armarRecalculosContables>>;

beforeAll(async () => {
  e = await armarRecalculosContables(entorno, 'recalculoscultivos');
});

describe('un flete que cubre dos aplicaciones y queda en espera', () => {
  it('anular una de ellas no se atora ni cambia la otra; con el enlace, todo se asienta', async () => {
    const [maiz, sorgo] = [await e.nuevoCiclo(), await e.nuevoCiclo(e.sorgoId)];
    const [a, b] = [await e.insumo(), await e.insumo()];
    const aplicacionA = await e.aplicar(maiz.cicloId, a.articuloId);
    await e.aplicar(sorgo.cicloId, b.articuloId);
    await e.flete([a.entradaId, b.entradaId], { monto: '60.00' });
    // El sorgo no tiene cuenta «en proceso»: el evento entero espera, también la parte del maíz.
    expect(await e.hechos('cultivos.insumos_recalculados')).toEqual([
      { estado: 'con_error', error_codigo: 'falta_enlace' },
    ]);

    await e.anularAplicacion(aplicacionA);

    expect((await e.hechos('cultivos.aplicacion_anulada')).map((hecho) => hecho.estado)).toEqual(['contabilizado']);
    expect(await e.auxiliar(maiz.cicloId)).toBe(0);
    expect(await e.auxiliar(sorgo.cicloId)).toBe(9_200);

    await e.enlace('cultivos_en_proceso', e.cuentas.enProcesoSorgo, e.sorgoId);
    await e.reprocesar();

    expect(await e.h.hechosConError()).toEqual([]);
    // Sin cuadrar por fecha: la anulación lleva todavía la fecha de hoy (CU-CT-d).
    expect((await e.saldos())[2]).toBe(0);
    const [delSorgo] = await comoPropietario<{ centavos: string }>(
      `select round(sum(l.debe - l.haber) * 100)::bigint::text as centavos from contabilidad.lineas_de_partida l
         join contabilidad.partidas p on p.id = l.partida_id
        where l.cuenta_id = $1 and p.estado = 'contabilizada'`,
      [e.cuentas.enProcesoSorgo],
    );
    expect(Number(delSorgo!.centavos)).toBe(9_200);
  });
});

/** Los montos de §9.1 en centavos, como cambios de materia prima, «en proceso» y variación. */
describe('un flete y una rebaja sobre un insumo aplicado (§9.1)', () => {
  it('con el ciclo abierto, cada uno llega al ciclo y su anulación lo devuelve', async () => {
    const { cicloId } = await e.nuevoCiclo();
    const insumo = await e.insumo();
    await e.aplicar(cicloId, insumo.articuloId);
    let id = '';

    expect(await e.cambios(async () => (id = await e.flete([insumo.entradaId])))).toEqual([1_800, 1_200, 0]);
    expect(await e.cambios(() => e.anularFlete(id))).toEqual([-1_800, -1_200, 0]);
    expect(await e.cambios(async () => (id = await e.rebaja(insumo.facturaId, '20.00')))).toEqual([-1_200, -800, 0]);
    expect(await e.cambios(() => e.anularRebaja(id))).toEqual([1_200, 800, 0]);
    expect(await e.auxiliar(cicloId)).toBe(8_000);
  });

  it('con el ciclo cerrado quedan en variación y al reabrir vuelven al ciclo', async () => {
    const { cicloId } = await e.nuevoCiclo();
    const insumo = await e.insumo();
    await e.aplicar(cicloId, insumo.articuloId);
    await e.cerrar(cicloId);
    let id = '';

    expect(await e.cambios(() => e.flete([insumo.entradaId]))).toEqual([1_800, 0, 1_200]);
    expect(await e.cambios(async () => (id = await e.rebaja(insumo.facturaId, '20.00')))).toEqual([-1_200, 0, -800]);
    expect(await e.cambios(() => e.anularRebaja(id))).toEqual([1_200, 0, 800]);
    // Los 8,000 siguen en la cosecha: al reabrir, los 1,200 del flete pasan de variación al ciclo.
    expect(await e.cambios(() => e.reabrir(cicloId))).toEqual([0, 1_200, -1_200]);
    expect(await e.auxiliar(cicloId)).toBe(1_200);
    // Con el ciclo ya reabierto, otra rebaja vuelve a llegar al ciclo.
    expect(await e.cambios(() => e.rebaja(insumo.facturaId, '20.00'))).toEqual([-1_200, -800, 0]);
    expect(await e.h.hechosConError()).toEqual([]);
  });

  it('una aplicación con fecha anterior a un flete ya registrado recibe su parte (H-2)', async () => {
    const { cicloId } = await e.nuevoCiclo();
    const insumo = await e.insumo();
    await e.flete([insumo.entradaId]);

    expect(await e.cambios(() => e.aplicar(cicloId, insumo.articuloId))).toEqual([-9_200, 9_200, 0]);
    expect(await e.auxiliar(cicloId)).toBe(9_200);
  });

  it.each(['con el ciclo abierto', 'con un recálculo devuelto al reabrir'])(
    'anular la aplicación con flete %s deja el ciclo y la variación en 0',
    async (caso) => {
      const { cicloId } = await e.nuevoCiclo();
      const insumo = await e.insumo();
      const cambios = await e.cambios(async () => {
        const aplicacionId = await e.aplicar(cicloId, insumo.articuloId);
        const cosechaId = caso === 'con el ciclo abierto' ? null : await e.cerrar(cicloId);
        await e.flete([insumo.entradaId]);
        if (cosechaId) {
          await e.reabrir(cicloId);
          await e.anularCosecha(cosechaId);
        }
        await e.anularAplicacion(aplicacionId);
      });

      // Quedan las 100 libras a Q2.30: Q230.00 en materia prima.
      expect(cambios).toEqual([3_000, 0, 0]);
      expect(await e.auxiliar(cicloId)).toBe(0);
    },
  );
});
