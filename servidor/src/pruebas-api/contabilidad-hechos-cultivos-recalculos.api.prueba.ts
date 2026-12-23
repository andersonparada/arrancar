/**
 * CU-CT-c §9.1 y casos 1 a 4, 14 y 15 de §17: el flete, la rebaja y su anulación sobre insumos ya aplicados, hasta las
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
    await e.flete([a.entradaId, b.entradaId], '60.00');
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
