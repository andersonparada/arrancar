/**
 * El volumen de un recálculo (B-P6 de CT-INV-b). En la suite solo se cuentan consultas. La medición de tiempos se corre a
 * mano, con la máquina sin carga (`MEDIR_SALIDAS` salidas; las metas están en el diseño):
 * `MEDIR_SALIDAS=1000 BD_PRUEBAS=<prefijo> npm run probar:cola -w servidor -- contabilidad-volumen --testTimeout=900000`
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  prepararHechosDeInventarios,
  type EscenarioDeHechosDeInventarios,
} from './soporte/escenario-de-hechos-de-inventarios.js';
import { medirRecalculo } from './soporte/medicion-de-recalculo.js';

const SALIDAS_A_MEDIR = Number(process.env.MEDIR_SALIDAS ?? 0);

const entorno = usarEntornoApi();
let h: EscenarioDeHechosDeInventarios;

beforeAll(async () => {
  h = await prepararHechosDeInventarios(entorno, 'hechosinvvolumen');
});

async function partidasDelRecalculo(): Promise<number> {
  const [fila] = await comoPropietario<{ total: string }>(
    `select count(*) as total from contabilidad.partidas p
       join contabilidad.hechos he on he.evento_id = p.hecho_evento_id and he.empresa_id = p.empresa_id
      where p.empresa_id = $1 and he.nombre = 'inventarios.costo_recalculado'`,
    [h.e.cuenta.empresaId],
  );
  return Number(fila!.total);
}

describe('consultas de un recálculo', () => {
  it('con 100 salidas Contabilidad hace las mismas consultas que con 10, una partida por documento', async () => {
    const pocas = await medirRecalculo(h, 10);
    const muchas = await medirRecalculo(h, 100);

    expect(pocas.consultasEnContabilidad).toBeGreaterThan(0);
    expect(muchas.consultasEnContabilidad).toBe(pocas.consultasEnContabilidad);
    expect(await partidasDelRecalculo()).toBe(110);
    expect(await h.hechosConError()).toEqual([]);
  }, 300_000);
});

describe.runIf(SALIDAS_A_MEDIR > 0)('medición a mano', () => {
  it(`registra con fecha anterior sobre ${SALIDAS_A_MEDIR} salidas`, async () => {
    const medicion = await medirRecalculo(h, SALIDAS_A_MEDIR);

    const resultado = {
      salidas: SALIDAS_A_MEDIR,
      inventariosSegundos: (medicion.msEnTotal - medicion.msEnContabilidad) / 1000,
      contabilidadSegundos: medicion.msEnContabilidad / 1000,
      conElCandadoSegundos: medicion.msConElCandado / 1000,
      operacionCompletaSegundos: medicion.msEnTotal / 1000,
    };
    process.stdout.write(`MEDICION ${JSON.stringify(resultado)}\n`);
    expect(await partidasDelRecalculo()).toBeGreaterThanOrEqual(SALIDAS_A_MEDIR);
  });
});
