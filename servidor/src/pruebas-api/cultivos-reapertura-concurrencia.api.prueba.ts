/**
 * CU-6f: cargar la depreciación de un mes y reabrirlo en Activos fijos a la vez. Nunca debe quedar un mes reabierto con
 * cargos vigentes de Cultivos (se capitalizaría una depreciación que ya no existe).
 */
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { armarEscenarioDeSiembras, type EscenarioDeSiembras } from './soporte/escenario-de-ciclos.js';
import { recibirActivo } from './soporte/recibir-activo.js';

const RUTA = '/api/cultivos/cargos-por-depreciacion';
const entorno = usarEntornoApi();

let e: EscenarioDeSiembras;
let mes: string;
let tractorId: string;

const propietario = () => e.cuenta.propietario;
const vigentes = async () =>
  ((await propietario().get(`${RUTA}?mes=${mes}`)).cuerpo as Array<Record<string, any>>).filter(
    (c) => c.estado === 'vigente',
  );

async function cerrarElMes(): Promise<void> {
  const revision = await propietario().get(`/api/activos-fijos/depreciacion/${mes}/revision`);
  const cierre = await propietario().post(`/api/activos-fijos/depreciacion/${mes}/cerrar`, {
    huella: revision.cuerpo.huella,
  });
  expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
}

beforeAll(async () => {
  e = await armarEscenarioDeSiembras(entorno, 'reaperturaconcurrente', ['activos-fijos']);
  tractorId = await recibirActivo(e, {
    origenId: randomUUID(),
    descripcion: 'Tractor de la finca',
    costoCentavos: 15_000_000,
  });
  await propietario().get('/api/cultivos/rubros');
  mes = (await propietario().get('/api/activos-fijos/depreciacion')).cuerpo.siguienteMes as string;
});

describe('cargar y reabrir el mes a la vez', () => {
  it('nunca queda un mes reabierto con cargos vigentes', async () => {
    for (let vuelta = 0; vuelta < 4; vuelta++) {
      await cerrarElMes();

      const [carga, reapertura] = await Promise.all([
        propietario().post(RUTA, { localidadId: e.localidadId, mes, cargos: [{ activoFijoId: tractorId }] }),
        propietario().post(`/api/activos-fijos/depreciacion/${mes}/reabrir`, { motivo: 'Carrera de prueba' }),
      ]);

      const quedan = await vigentes();
      const detalle = `${carga.estado}/${reapertura.estado}`;
      if (reapertura.estado === 200) expect(quedan, detalle).toHaveLength(0);
      else {
        expect(reapertura.cuerpo.error?.codigo, detalle).toBe('mes_con_cargos_de_depreciacion_de_cultivos');
        expect(quedan, detalle).toHaveLength(1);
        for (const cargo of quedan) await propietario().post(`${RUTA}/${cargo.id}/anular`, { motivo: 'Prueba' });
        expect(
          (await propietario().post(`/api/activos-fijos/depreciacion/${mes}/reabrir`, { motivo: 'Otra' })).estado,
        ).toBe(200);
      }
    }
  });
});
