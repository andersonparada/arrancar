/**
 * PL-11c: al fijar desde cuándo salen los jornales de Planilla, ningún jornal queda anotado en los dos lados.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as cultivos from './planilla-dias-cultivos.soporte.js';
import * as dias from './planilla-dias.soporte.js';
import { usarEntornoApi } from './soporte/entorno-api.js';

const ORIGEN = 'cultivos.jornales.origen';
const DESDE = 'cultivos.jornales.origen_desde';
const entorno = usarEntornoApi();
let e: cultivos.EscenarioConSiembra;

beforeAll(async () => {
  e = await cultivos.prepararLaSiembra(entorno, 'sindoblejornal');
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.cuenta.empresaId });
}, 120_000);

afterAll(async () => {
  await cultivos.quitarElOrigen();
});

const fijar = (clave: string, valor: string) =>
  entorno.soporte.put(`/api/configuracion/${clave}`, { nivel: 'empresa', valor, motivo: 'Cambio de origen' });

async function enCultivos(fecha: string): Promise<string> {
  const creada = await e.cuenta.propietario.post('/api/cultivos/labores', {
    ...{ cicloId: e.cicloId, fecha, tipoDeLaborId: e.tipoId, jornales: '2', tarifa: '100.00' },
  });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  return creada.cuerpo.id as string;
}

async function enElDia(fecha: string): Promise<void> {
  const [persona] = e.gente as [string];
  const cuerpo = dias.cuerpoDelDia(e.escenario, {
    ...{ cuadrillaId: e.cuadrillaId, fecha, personas: [dias.presente(persona)] },
    tarjetas: [dias.tarjeta(e.deshije, [persona], { lugar: cultivos.enLaSiembra(e.cicloId, e.lotes[0]) })],
  });
  const anotado = await e.cuenta.propietario.post(dias.RUTA_DE_DIAS, cuerpo);
  expect(anotado.estado, JSON.stringify(anotado.cuerpo)).toBe(201);
}

describe('ningún jornal se cuenta dos veces', () => {
  it('no empieza sobre jornales ya anotados en Cultivos, ni al poner la fecha ni al pasar a «De Planilla»', async () => {
    await enCultivos('2026-05-11');

    const encima = await fijar(DESDE, '2026-05-11');
    expect(encima.cuerpo.error).toMatchObject({ codigo: 'inicio_de_jornales_con_labores_en_cultivos' });
    expect(encima.cuerpo.error.mensaje).toContain(
      'hasta el 11/05/2026. Si esos días ya se pagaron, ponga como inicio el 12/05/2026',
    );

    expect((await fijar(DESDE, '2026-05-12')).estado).toBe(204);
    const despues = await enCultivos('2026-05-13');

    const cambio = await fijar(ORIGEN, 'planilla');
    expect(cambio.cuerpo.error).toMatchObject({ codigo: 'inicio_de_jornales_con_labores_en_cultivos' });

    const anulada = await e.cuenta.propietario.post(`/api/cultivos/labores/${despues}/anular`, {
      motivo: 'Se anota en la cuadrilla',
    });
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect((await fijar(ORIGEN, 'planilla')).estado).toBe(204);
  });

  it('con días de la cuadrilla no atrasa el inicio ni vuelve a «De Cultivos»', async () => {
    await enElDia('2026-05-14');

    for (const [clave, valor] of [
      [DESDE, '2026-05-18'],
      [ORIGEN, 'cultivos'],
    ] as const) {
      const rechazo = await fijar(clave, valor);
      expect(rechazo.cuerpo.error).toMatchObject({ codigo: 'inicio_de_jornales_despues_de_lo_anotado_en_el_dia' });
      expect(rechazo.cuerpo.error.mensaje).toContain('desde el 14/05/2026');
    }
    expect((await fijar(DESDE, '2026-05-14')).estado).toBe(204);
  });
});
