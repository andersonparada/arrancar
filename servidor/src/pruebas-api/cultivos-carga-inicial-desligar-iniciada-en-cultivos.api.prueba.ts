/** CU-9, segunda revisión: una plantación que pasó a producción desde Cultivos no se desliga de la carga inicial. */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { armarEscenarioDeSiembras, type EscenarioDeSiembras } from './soporte/escenario-de-ciclos.js';
import {
  RUTA_DE_CICLOS,
  RUTA_DE_PLANTACIONES,
  crearPlantacion,
  crearRubro,
  fijarInicio,
  rutaDeSaldo,
} from './soporte/escenario-de-carga-inicial-de-cultivos.js';

const entorno = usarEntornoApi();
let e: EscenarioDeSiembras;
let propietario: ClienteApi;
let rubroId = '';

const filasDe = async (cicloId: string) =>
  (await propietario.get(`${RUTA_DE_CICLOS}/${cicloId}/costos`)).cuerpo.filas as unknown[];

beforeAll(async () => {
  e = await armarEscenarioDeSiembras(entorno, 'cargadesliga', ['activos-fijos']);
  propietario = e.cuenta.propietario;
  rubroId = await crearRubro(e);
  await fijarInicio(e, '2026-12-01');
});

describe('desligar una plantación que pasó a producción desde Cultivos', () => {
  it('responde plantacion_no_ligada_a_la_carga con la corrección en el mensaje y no cambia nada', async () => {
    const plantacion = await crearPlantacion(e);
    await propietario.post(rutaDeSaldo(plantacion.cicloId), {
      fechaDeCorte: '2026-11-30',
      renglones: [{ rubroId, monto: '900.00' }],
    });
    const iniciada = await propietario.post(`${RUTA_DE_PLANTACIONES}/${plantacion.id}/iniciar-produccion`, {
      fecha: '2026-12-10',
    });
    expect(iniciada.estado, JSON.stringify(iniciada.cuerpo)).toBe(200);
    const antes = (await propietario.get(`${RUTA_DE_PLANTACIONES}/${plantacion.id}`)).cuerpo;
    const filasAntes = await filasDe(plantacion.cicloId);
    const auditoriaAntes = await comoPropietario('select id from core.auditoria where registro_id = $1', [
      plantacion.id,
    ]);

    const respuesta = await propietario.post(`${RUTA_DE_PLANTACIONES}/${plantacion.id}/desligar-activo`, {
      motivo: 'Creí que era de la carga',
    });

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('plantacion_no_ligada_a_la_carga');
    expect(respuesta.cuerpo.error.mensaje).toContain('anular inicio de producción');
    expect((await propietario.get(`${RUTA_DE_PLANTACIONES}/${plantacion.id}`)).cuerpo).toEqual(antes);
    expect((await propietario.get(`${RUTA_DE_CICLOS}/${plantacion.cicloId}`)).cuerpo.estado).toBe('cerrado');
    expect(await filasDe(plantacion.cicloId)).toEqual(filasAntes);
    expect(await comoPropietario('select id from core.auditoria where registro_id = $1', [plantacion.id])).toEqual(
      auditoriaAntes,
    );
  });
});
