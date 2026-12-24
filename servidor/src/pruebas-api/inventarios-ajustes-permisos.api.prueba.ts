/**
 * Quién puede qué con los ajustes (INV-9): permisos por acción, alcance por bodega, costos solo con `costos.ver` y las
 * acciones que se cruzan sobre el mismo ajuste.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  AJUSTES,
  anularAjuste,
  aprobarAjuste,
  prepararAjustes,
  rechazarAjuste,
  registrarAjuste,
} from './soporte/escenario-de-ajustes.js';
import { crearArticulo, type EscenarioDeKardex } from './soporte/escenario-de-kardex.js';
import { existenciasPorBodega } from './soporte/escenario-de-traslados.js';

const entorno = usarEntornoApi();
let e: EscenarioDeKardex;
let bodegaAjena: string;
let aprobador: ClienteApi;
let soloRegistra: ClienteApi;
let sinAcceso: ClienteApi;
let sinCostos: ClienteApi;

const propietario = () => e.cuenta.propietario;
const codigo = (respuesta: { cuerpo: any }) => respuesta.cuerpo.error?.codigo;
const existencia = async (bodegaId = e.bodegaId) => (await existenciasPorBodega(propietario(), e.articuloId))[bodegaId];

const ajusteDe = (cantidad: string, cambios: Record<string, unknown> = {}) =>
  registrarAjuste(propietario(), {
    bodegaId: e.bodegaId,
    fecha: '2026-03-05',
    lineas: [{ articuloId: e.articuloId, cantidad, ...cambios }],
  });

beforeAll(async () => {
  ({ e, bodegaAjena, aprobador, soloRegistra, sinAcceso, sinCostos } = await prepararAjustes(entorno, 'ajustesperm'));
});

afterAll(async () => {
  expect(await cuadreDelKardex(e.cuenta.empresaId)).toEqual([]);
});

describe('permisos y bodegas', () => {
  it('registrar, aprobar y anular exigen cada uno su permiso', async () => {
    const registrado = (await ajusteDe('-1')).cuerpo;

    expect((await aprobarAjuste(soloRegistra, registrado.id)).estado).toBe(403);
    expect((await anularAjuste(soloRegistra, registrado.id)).estado).toBe(403);
    expect((await rechazarAjuste(soloRegistra, registrado.id)).estado).toBe(403);
    expect((await registrarAjuste(aprobador, { bodegaId: e.bodegaId, fecha: '2026-03-05', lineas: [] })).estado).toBe(
      400,
    );
    expect(
      (
        await registrarAjuste(aprobador, {
          bodegaId: e.bodegaId,
          fecha: '2026-03-05',
          lineas: [{ articuloId: e.articuloId, cantidad: '-1' }],
        })
      ).estado,
    ).toBe(403);
    await rechazarAjuste(aprobador, registrado.id);
  });

  it('quien no tiene asignada la bodega no registra ni ve sus ajustes', async () => {
    const registrado = (await ajusteDe('-1')).cuerpo;

    const intento = await registrarAjuste(sinAcceso, {
      bodegaId: e.bodegaId,
      fecha: '2026-03-05',
      lineas: [{ articuloId: e.articuloId, cantidad: '-1' }],
    });

    expect(intento.estado).toBe(404);
    expect((await sinAcceso.get(`${AJUSTES}/${registrado.id}`)).estado).toBe(404);
    expect((await sinAcceso.get(AJUSTES)).cuerpo).toEqual([]);
    expect((await soloRegistra.get(`${AJUSTES}/${registrado.id}`)).estado).toBe(200);
    await rechazarAjuste(aprobador, registrado.id);
  });

  it('una bodega de la cuenta sin acceso del usuario ve sus ajustes solo con alcance total', async () => {
    const enBodegaAjena = await registrarAjuste(propietario(), {
      bodegaId: bodegaAjena,
      fecha: '2026-03-05',
      lineas: [{ articuloId: e.articuloId, cantidad: '5', costoTotal: '9.00' }],
    });

    expect(enBodegaAjena.estado).toBe(201);
    expect((await soloRegistra.get(`${AJUSTES}/${enBodegaAjena.cuerpo.id}`)).estado).toBe(404);
    expect((await aprobador.get(`${AJUSTES}/${enBodegaAjena.cuerpo.id}`)).estado).toBe(200);
    await rechazarAjuste(aprobador, enBodegaAjena.cuerpo.id);
  });

  it('sin el permiso de costos las líneas no llevan montos', async () => {
    // Un artículo sin entradas: es el único sobrante que guarda el costo escrito.
    const sinReferencia = await crearArticulo(propietario(), e.referencias);
    const registrado = (await ajusteDe('5', { articuloId: sinReferencia, costoTotal: '9.00' })).cuerpo;

    expect((await sinCostos.get(`${AJUSTES}/${registrado.id}`)).cuerpo.lineas[0].costoTotal).toBeNull();
    expect((await aprobador.get(`${AJUSTES}/${registrado.id}`)).cuerpo.lineas[0].costoTotal).toBe('9.00');
    await rechazarAjuste(aprobador, registrado.id);
  });

  it('la lista filtra por estado', async () => {
    const lista = (await aprobador.get(`${AJUSTES}?estado=rechazado`)).cuerpo as Array<{ estado: string }>;

    expect(lista.length).toBeGreaterThan(0);
    expect(lista.every((ajuste) => ajuste.estado === 'rechazado')).toBe(true);
  });
});

describe('concurrencia', () => {
  it('dos aprobaciones a la vez del mismo ajuste: una gana y la otra lo ve ya aprobado', async () => {
    const registrado = (await ajusteDe('-3')).cuerpo;
    const antes = await existencia();

    const respuestas = await Promise.all([
      aprobarAjuste(aprobador, registrado.id),
      aprobarAjuste(aprobador, registrado.id),
    ]);

    expect(respuestas.map((r) => r.estado).sort()).toEqual([200, 422]);
    expect(respuestas.map(codigo).filter(Boolean)).toEqual(['ajuste_no_por_aprobar']);
    expect(Number(await existencia())).toBe(Number(antes) - 3);
    await anularAjuste(aprobador, registrado.id);
  });

  it('aprobar y rechazar a la vez: solo uno de los dos se aplica', async () => {
    const registrado = (await ajusteDe('-2')).cuerpo;

    const [aprobado, rechazado] = await Promise.all([
      aprobarAjuste(aprobador, registrado.id),
      rechazarAjuste(aprobador, registrado.id),
    ]);

    expect([aprobado.estado, rechazado.estado].sort()).toEqual([200, 422]);
    const final = (await aprobador.get(`${AJUSTES}/${registrado.id}`)).cuerpo;
    expect(['aprobado', 'rechazado']).toContain(final.estado);
    if (final.estado === 'aprobado') await anularAjuste(aprobador, registrado.id);
  });
});
