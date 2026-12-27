/**
 * La empresa opera desde enero de 2026 y su contabilidad empieza en febrero (CT-ORI-r): lo que se anota en enero entra
 * en la apertura, y anularlo en marzo pide la partida contraria.
 */
import { expect } from 'vitest';
import { armarLaApertura, exigir } from './apertura-de-inventarios.js';
import type { EntornoApi } from './entorno-api.js';
import {
  prepararHechosDeInventarios,
  type EscenarioDeHechosDeInventarios,
} from './escenario-de-hechos-de-inventarios.js';
import { entrada, salida } from './escenario-de-kardex.js';
import { cerrarLaCarga } from './escenario-de-puente-de-inventarios.js';
import type { EscenarioDeRecepciones } from './escenario-de-recepciones.js';
import { enElInstante } from './reloj.js';

export const INICIO_EN_FEBRERO = '2026-02-01';
const EL_10_DE_MARZO = '2026-03-10T18:00:00Z';

/** Una entrada manual de enero; devuelve su documento. */
export async function entradaDeEnero(
  e: EscenarioDeRecepciones,
  { cantidad, costoTotal, dia = '05' }: { cantidad: string; costoTotal: string; dia?: string },
) {
  const renglones = [{ articuloId: e.articuloId, cantidad, costoTotal }];
  const datos = { bodegaId: e.bodegaId, fecha: `2026-01-${dia}`, causa: 'produccion_propia', renglones };
  return exigir(await entrada(e.cuenta.propietario, datos)).id as string;
}

export async function salidaDeEnero(e: EscenarioDeRecepciones, cantidad: string, dia = '20') {
  const renglones = [{ articuloId: e.articuloId, cantidad }];
  const datos = { bodegaId: e.bodegaId, fecha: `2026-01-${dia}`, renglones };
  return exigir(await salida(e.cuenta.propietario, e, datos)).id as string;
}

/** Prepara la empresa con lo que `enero` anote; con `antesDeArmar`, algo pasa antes de que se arme la apertura. */
export async function conLoDeEnero(
  entorno: EntornoApi,
  usuario: string,
  pasos: {
    enero: (e: EscenarioDeRecepciones) => Promise<unknown>;
    antesDeArmar?: (h: EscenarioDeHechosDeInventarios) => Promise<unknown>;
    modulosExtra?: string[];
  },
): Promise<EscenarioDeHechosDeInventarios> {
  const h = await prepararHechosDeInventarios(entorno, usuario, {
    modulosExtra: pasos.modulosExtra,
    inicio: { fecha: INICIO_EN_FEBRERO, caso: 'posterior' },
    antesDeIniciar: async (e) => {
      await pasos.enero(e);
      await cerrarLaCarga(e);
    },
  });
  await pasos.antesDeArmar?.(h);
  await armarLaApertura(h);
  exigir(await h.propietario.post('/api/contabilidad/hechos/reprocesar', {}));
  return h;
}

/** Anula en marzo un registro de Inventarios, por su ruta (`salidas/<id>`, `ajustes/<id>`…). */
export async function anularEnMarzo(
  { propietario }: EscenarioDeHechosDeInventarios,
  registro: string,
  quien = propietario,
) {
  const respuesta = await enElInstante(EL_10_DE_MARZO, () =>
    quien.post(`/api/inventarios/${registro}/anular`, { motivo: 'Se anotó mal' }),
  );
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);
}
