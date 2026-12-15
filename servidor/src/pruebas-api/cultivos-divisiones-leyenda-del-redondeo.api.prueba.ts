/**
 * CU-6e-P5: en la hoja de costo del ciclo nuevo solo es «ajuste de redondeo de la división» el renglón que mueve un
 * centavo en un rubro que el hecho no tocó (`esDeRedondeo`), no todo el ajuste.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import { armarEscenarioDeAsignaciones } from './soporte/escenario-de-asignaciones.js';
import { ayudantesDeDivision } from './soporte/escenario-de-costo-tardio.js';

const ANTES_DE_LA_DIVISION = '2026-06-15';
const entorno = usarEntornoApi();
let a: ReturnType<typeof ayudantesDeDivision>;
let rubroPrincipalId = '';

beforeAll(async () => {
  instalarDestinoFalso();
  const e = await armarEscenarioDeAsignaciones(entorno, 'divleyenda');
  rubroPrincipalId = e.rubroId;
  a = ayudantesDeDivision(e);
});

/** Revisa los renglones de ajuste que no se habían visto y devuelve cuántos son de redondeo. */
async function revisarLeyendas(cicloNuevoId: string, rubroDelHecho: string, vistas: Set<string>): Promise<number> {
  let deRedondeo = 0;
  for (const fila of await a.filasDe(cicloNuevoId)) {
    if (fila.traslado?.tipo !== 'ajuste' || vistas.has(fila.id)) continue;
    vistas.add(fila.id);
    expect(fila.traslado.esDeRedondeo).toBe(fila.rubroId !== rubroDelHecho);
    if (fila.traslado.esDeRedondeo) deRedondeo += 1;
  }
  return deRedondeo;
}

describe('la leyenda del redondeo', () => {
  it('solo el renglón de un rubro que el hecho no tocó es «ajuste de redondeo»', async () => {
    const rubros = [
      rubroPrincipalId,
      await a.crearRubro(`Abono ${Date.now()}`),
      await a.crearRubro(`Riego ${Date.now()}`),
    ];
    const origen = await a.cicloConCosto('0.02');
    for (const rubroId of rubros.slice(1)) await a.asignar(origen.cicloId, '0.02', { rubroId });
    const division = await a.dividir(origen);
    const vistas = new Set<string>();
    let deRedondeo = 0;

    for (let vuelta = 0; vuelta < 9; vuelta += 1) {
      const rubroId = rubros[vuelta % 3] ?? rubroPrincipalId;
      await a.asignar(origen.cicloId, '0.01', { fecha: ANTES_DE_LA_DIVISION, rubroId });
      deRedondeo += await revisarLeyendas(division.cicloNuevoId, rubroId, vistas);
    }

    expect(deRedondeo).toBeGreaterThan(0);
  });

  it('el ajuste de un solo rubro nunca es de redondeo', async () => {
    const origen = await a.cicloConCosto('100');
    const division = await a.dividir(origen);

    await a.asignar(origen.cicloId, '40', { fecha: ANTES_DE_LA_DIVISION });

    expect(await revisarLeyendas(division.cicloNuevoId, rubroPrincipalId, new Set())).toBe(0);
  });
});
