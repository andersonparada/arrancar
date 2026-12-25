/**
 * CIERRE-CIFRAS: el kardex quita desde su fecha la cosecha o la aplicación anulada, así que el costo y la contabilidad
 * también; con el mes ya cerrado en Contabilidad no se anula.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { cerrarMes } from './soporte/escenario-de-cierre-mensual.js';
import { armarProduccionContable } from './soporte/escenario-de-produccion-contable.js';

const COSECHAS = '/api/cultivos/cosechas';
const APLICACIONES = '/api/cultivos/aplicaciones';
const entorno = usarEntornoApi();
let e: Awaited<ReturnType<typeof armarProduccionContable>>;

beforeAll(async () => {
  e = await armarProduccionContable(entorno, 'fechadeanulacion');
});

async function producir(): Promise<{ aplicacionId: string; cosechaId: string }> {
  const cicloId = await e.nuevoCiclo();
  const aplicacionId = await e.aplicar(cicloId);
  const cosecha = await e.propietario.post(COSECHAS, {
    ...{ cicloId, fecha: '2026-09-15', bodegaId: e.bodegaId },
    renglones: [{ articuloId: e.maizId, cantidad: '100', metodoDeMedicion: 'bascula' }],
  });
  expect(cosecha.estado, JSON.stringify(cosecha.cuerpo)).toBe(201);
  return { aplicacionId, cosechaId: cosecha.cuerpo.id as string };
}

/** Las fechas de las filas contrarias del costo y de las partidas que quedaron después de la cosecha. */
async function fechasTrasAnular(origenes: string[]) {
  const contrarias = await comoPropietario<{ fecha: string }>(
    `select fecha::text from cultivos.costos_del_ciclo
      where empresa_id = $1 and es_reversa and origen_id = any($2::uuid[]) order by fecha`,
    [e.e.cuenta.empresaId, origenes],
  );
  const [partidas] = await comoPropietario<{ total: string }>(
    `select count(*)::text as total from contabilidad.partidas
      where empresa_id = $1 and estado = 'contabilizada' and fecha > '2026-09-15'`,
    [e.e.cuenta.empresaId],
  );
  return { contrarias: contrarias.map(({ fecha }) => fecha), partidasPosteriores: Number(partidas!.total) };
}

describe('anular una cosecha y una aplicación', () => {
  it('con su mes abierto, el costo y la contabilidad se revierten en la fecha del documento', async () => {
    const { aplicacionId, cosechaId } = await producir();

    await e.anular(`${COSECHAS}/${cosechaId}`);
    await e.anular(`${APLICACIONES}/${aplicacionId}`);

    expect(await fechasTrasAnular([aplicacionId, cosechaId])).toEqual({
      contrarias: ['2026-05-10', '2026-09-15'],
      partidasPosteriores: 0,
    });
  });

  it('con el mes cerrado en Contabilidad e Inventarios abierto, se rechaza y dice qué hacer', async () => {
    const { aplicacionId, cosechaId } = await producir();
    for (let mes = 1; mes <= 9; mes += 1) {
      const cierre = await cerrarMes(e.propietario, mes, { motivo: 'Cifras de la prueba' });
      expect(cierre.estado, `${mes}: ${JSON.stringify(cierre.cuerpo)}`).toBe(200);
    }

    for (const ruta of [`${COSECHAS}/${cosechaId}`, `${APLICACIONES}/${aplicacionId}`]) {
      const respuesta = await e.propietario.post(`${ruta}/anular`, { motivo: 'Se anotó dos veces' });
      expect(respuesta.cuerpo.error).toMatchObject({ codigo: 'mes_cerrado' });
      expect(respuesta.cuerpo.error.mensaje).toContain('ya está cerrado en Contabilidad');
    }
  });
});
