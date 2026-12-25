/** PL-11a: toda tarjeta de siembra se reparte como producción de Cultivos, también en una planilla calculada. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as cultivos from './planilla-dias-cultivos.soporte.js';
import { guardado } from './planilla-dias-corregir.soporte.js';
import * as dias from './planilla-dias.soporte.js';
import { RUTA_DE_PLANILLAS, crearPlanillaDeLaSemana } from './planilla-planillas.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';

const entorno = usarEntornoApi();
let e: cultivos.EscenarioConSiembra;
let planillaId: string;

/** La semana `semana(10)` de las pruebas: del 11 al 17 de mayo. */
const FECHA = '2026-05-11';

beforeAll(async () => {
  e = await cultivos.prepararLaSiembra(entorno, 'repartosiembra', ['activos-fijos']);
  await cultivos.jornalesDePlanilla(e.cuenta);
  const gente = e.gente.slice(0, 1);
  await guardado(
    e.cuenta.propietario,
    dias.cuerpoDelDia(e.escenario, {
      cuadrillaId: e.cuadrillaId,
      fecha: FECHA,
      personas: gente.map((id) => dias.presente(id)),
      tarjetas: [dias.tarjeta(e.deshije, gente, { lugar: cultivos.enLaSiembra(e.cicloId, e.lotes[0]) })],
    }),
  );
  planillaId = (await crearPlanillaDeLaSemana(e.cuenta, e.escenario, 10)).id;
  const calculo = await e.cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});
  expect(calculo.estado, JSON.stringify(calculo.cuerpo)).toBe(200);
}, 180_000);

afterAll(async () => {
  await cultivos.quitarElOrigen();
});

describe('el reparto de la labor de una siembra', () => {
  it('es de producción y de Cultivos, con su tarjeta', async () => {
    const filas = await comoPropietario<{ destino: string; modulo_de_rubro: string | null; tarjeta: boolean }>(
      `select c.destino, c.modulo_de_rubro, c.tarjeta_id is not null as tarjeta
         from planilla.costos_de_recibo c join planilla.recibos r on r.id = c.recibo_id
        where r.planilla_id = $1 and r.trabajador_id = $2 order by tarjeta`,
      [planillaId, e.gente[0]],
    );

    expect(filas).toEqual([
      expect.objectContaining({ modulo_de_rubro: null, tarjeta: false }),
      { destino: 'produccion', modulo_de_rubro: 'cultivos', tarjeta: true },
    ]);
  });
});
