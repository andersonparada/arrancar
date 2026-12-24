/** La rentabilidad filtrada por un ciclo: las mismas cifras de él, sin lo sin asignar, y solo de un ciclo que se ve. */
import { afterAll, describe, expect, it, vi } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { armarEscenarioDeLotes } from './soporte/escenario-de-lotes-vendidos.js';
import {
  leerReporte,
  PERIODO_DE_REPORTES,
  RUTA_DE_REPORTES,
  type ReporteLeido,
} from './soporte/escenario-de-reportes-de-cultivos.js';

vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-10T18:00:00Z') });
afterAll(() => vi.useRealTimers());

const entorno = usarEntornoApi();

describe('la rentabilidad de un solo ciclo', () => {
  it('trae las mismas cifras de ese ciclo, sin lo sin asignar; uno ajeno no existe', async () => {
    const x = await armarEscenarioDeLotes(entorno, 'Ciclo filtrado');
    const completa = await leerReporte('rentabilidad', x.propietario);
    const ruta = `${RUTA_DE_REPORTES}/rentabilidad?${PERIODO_DE_REPORTES}&cicloId=`;

    const filtrada = await x.propietario.get(`${ruta}${x.cicloId}`);
    const ajena = await x.propietario.get(`${ruta}00000000-0000-4000-8000-000000000000`);

    expect(filtrada.estado, JSON.stringify(filtrada.cuerpo)).toBe(200);
    const { ciclo, filas, secciones } = filtrada.cuerpo as ReporteLeido & { ciclo: { id: string; nombre: string } };
    expect(ciclo.id).toBe(x.cicloId);
    expect(filas).toHaveLength(1);
    expect(filas).toEqual(completa.filas.filter((fila) => fila.ciclo === 'LOT-CIC'));
    expect(secciones.map((s) => s.clave)).toEqual(['por-parcela']);
    expect(secciones[0]!.filas.length).toBeGreaterThan(0);
    expect(ajena.estado).toBe(404);
  });
});
