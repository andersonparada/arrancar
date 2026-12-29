/**
 * CA-1a: la partida de cierre no se escribe ni se cambia a mano, la base no la admite fuera del período 13 y un
 * período no queda definitivo sin haber estado cerrado.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  RUTA_DE_PARTIDAS,
  cuerpoDePartida,
  empresaConCuentas,
  type EmpresaConCuentas,
} from './soporte/escenario-de-partidas-api.js';

const entorno = usarEntornoApi();
let empresa: EmpresaConCuentas;
const propietario = () => empresa.cuenta.propietario;

beforeAll(async () => {
  empresa = await empresaConCuentas(entorno, 'partidadecierre');
});

/** Un borrador de cierre como los que se podían escribir antes: hoy solo existe si ya estaba en la base. */
async function borradorDeCierre(): Promise<string> {
  const cuerpo = cuerpoDePartida(empresa, { tipo: 'ajuste', fecha: '2025-12-31', periodo13: true });
  await comoPropietario(`update contabilidad.inicios set fecha = '2025-01-01' where empresa_id = $1`, [
    empresa.cuenta.empresaId,
  ]);
  const creada = await propietario().post(RUTA_DE_PARTIDAS, cuerpo);
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  await comoPropietario(`update contabilidad.partidas set tipo = 'cierre' where id = $1`, [creada.cuerpo.id]);
  return creada.cuerpo.id as string;
}

describe('la partida de cierre no se escribe a mano', () => {
  it('no se crea con ese tipo', async () => {
    const creada = await propietario().post(RUTA_DE_PARTIDAS, cuerpoDePartida(empresa, { tipo: 'cierre' }));

    expect(creada.estado).toBe(400);
  });

  it('un borrador que quedó no se contabiliza, ni se envía ni se edita, y sí se elimina', async () => {
    const id = await borradorDeCierre();
    const ruta = `${RUTA_DE_PARTIDAS}/${id}`;

    for (const intento of [
      await propietario().post(`${ruta}/contabilizar`, {}),
      await propietario().post(`${ruta}/enviar`, {}),
      await propietario().put(ruta, cuerpoDePartida(empresa)),
    ]) {
      expect(intento.cuerpo.error).toMatchObject({ codigo: 'partida_de_cierre_no_se_cambia_a_mano' });
    }
    expect((await propietario().delete(ruta)).estado).toBe(204);
  });

  it('la base no admite una partida de cierre fuera del período 13', async () => {
    const creada = await propietario().post(RUTA_DE_PARTIDAS, cuerpoDePartida(empresa));

    await expect(
      comoPropietario(`update contabilidad.partidas set tipo = 'cierre' where id = $1`, [creada.cuerpo.id]),
    ).rejects.toThrow(/partidas_cierre_solo_en_el_13/);
  });
});

describe('un período definitivo', () => {
  it('la base no lo admite sin haber estado cerrado', async () => {
    await propietario().post(RUTA_DE_PARTIDAS, cuerpoDePartida(empresa, { fecha: '2026-03-10' }));

    await expect(
      comoPropietario(
        `update contabilidad.periodos set estado = 'definitivo', definitivo_por = 'cierre_de_ejercicio', cerrado_en = now()
          where empresa_id = $1 and ejercicio = 2026 and mes = 3`,
        [empresa.cuenta.empresaId],
      ),
    ).rejects.toThrow(/Solo un período cerrado queda definitivo/);
  });
});
