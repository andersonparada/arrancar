/**
 * Los ajustes y el cierre del mes (INV-9, §6.11): un ajuste por aprobar con fecha del mes o anterior solo avisa, deja de
 * avisar cuando se aprueba o se rechaza, y un ajuste aprobado no se anula con el mes cerrado.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  anularAjuste,
  aprobarAjuste,
  prepararAjustes,
  rechazarAjuste,
  registrarAjuste,
  type EscenarioDeAjustesApi,
} from './soporte/escenario-de-ajustes.js';
import { cerrarMes, revisarMes } from './soporte/escenario-de-cierres.js';

const entorno = usarEntornoApi();
let a: EscenarioDeAjustesApi;

const propietario = () => a.e.cuenta.propietario;
const avisos = async () =>
  ((await revisarMes(propietario(), '2026-03-01')).cuerpo.hallazgos as Array<{ codigo: string; cantidad: number }>)
    .filter((hallazgo) => hallazgo.codigo === 'ajustes_por_aprobar')
    .map((hallazgo) => hallazgo.cantidad);
const ajusteDe = (cantidad: string) =>
  registrarAjuste(propietario(), {
    bodegaId: a.e.bodegaId,
    fecha: '2026-03-05',
    lineas: [{ articuloId: a.e.articuloId, cantidad }],
  });

beforeAll(async () => {
  a = await prepararAjustes(entorno, 'ajustescierre');
});

afterAll(async () => {
  expect(await cuadreDelKardex(a.e.cuenta.empresaId)).toEqual([]);
});

describe('la revisión del cierre', () => {
  it('avisa de los ajustes por aprobar y deja de avisar al aprobarlos o rechazarlos', async () => {
    expect(await avisos()).toEqual([]);
    const uno = (await ajusteDe('-1')).cuerpo;
    const otro = (await ajusteDe('-2')).cuerpo;
    expect(await avisos()).toEqual([2]);

    await aprobarAjuste(a.aprobador, uno.id);
    await rechazarAjuste(a.aprobador, otro.id);

    expect(await avisos()).toEqual([]);
  });

  it('un aviso no impide cerrar, y con el mes cerrado el ajuste aprobado ya no se anula', async () => {
    const aprobado = (await ajusteDe('-1')).cuerpo;
    await aprobarAjuste(a.aprobador, aprobado.id);
    await ajusteDe('-1');
    expect(await avisos()).toEqual([1]);

    expect((await cerrarMes(propietario(), '2026-03-01')).estado).toBe(200);

    const intento = await anularAjuste(a.aprobador, aprobado.id);
    expect(intento.estado).toBe(422);
    expect(intento.cuerpo.error.codigo).toBe('mes_cerrado');
  });

  it('un ajuste con fecha de un mes cerrado no se aprueba', async () => {
    const pendiente = (await ajusteDe('-1')).cuerpo;

    const respuesta = await aprobarAjuste(a.aprobador, pendiente.id);

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('mes_cerrado');
    expect((await rechazarAjuste(a.aprobador, pendiente.id)).cuerpo.estado).toBe('rechazado');
  });
});
