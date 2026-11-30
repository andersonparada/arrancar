/**
 * Lo que propone un inventario cerrado (AFI-8): dividir y dar de baja el faltante de un grupo, dar de baja lo no
 * encontrado, anotar las unidades de más como sobrante y trasladar lo hallado en otra localidad, todo ligado al inventario.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import {
  BAJAS,
  bajaPorFaltante,
  INVENTARIOS,
  prepararInventarios,
  TRASLADOS,
  trasladoA,
  type EscenarioDeInventarioFisico,
} from './soporte/escenario-de-inventario-fisico.js';

const entorno = usarEntornoApi();
let h: EscenarioDeInventarioFisico;

beforeAll(async () => {
  instalarDestinoFalso();
  h = await prepararInventarios(entorno, 'afinventariospropuestas');
});

afterAll(() => vi.restoreAllMocks());

describe('cerrar y las propuestas (AFI-8)', () => {
  it('pide confirmar los pendientes, propone dividir y dar de baja el faltante, y la baja queda ligada', async () => {
    const sillas = await h.activoEn(h.finca, { cantidad: 50 });
    await h.activoEn(h.finca);
    const { cuerpo: inventario } = await h.abrir();
    await h.contar(inventario.id, { activoId: sillas.id, cantidadEncontrada: 48 });

    const sinConfirmar = await h.cuenta.propietario.post(`${INVENTARIOS}/${inventario.id}/cerrar`, {});
    const cerrado = await h.cerrar(inventario.id);

    expect(sinConfirmar.cuerpo.error.codigo).toBe('inventario_con_pendientes');
    expect(cerrado.estado, JSON.stringify(cerrado.cuerpo)).toBe(200);
    const propuesta = cerrado.cuerpo.propuestas.find((p: { activoId: string }) => p.activoId === sillas.id);
    expect(propuesta).toMatchObject({ tipo: 'baja', cantidad: 2, divide: true, causa: 'faltante_de_inventario' });

    const demasiadas = await h.cuenta.propietario.post(BAJAS, bajaPorFaltante(sillas.id, inventario.id, 3));
    const baja = await h.cuenta.propietario.post(BAJAS, bajaPorFaltante(sillas.id, inventario.id, 2));

    expect([demasiadas.estado, demasiadas.cuerpo.error.codigo]).toEqual([422, 'faltante_no_propuesto']);
    expect(baja.estado, JSON.stringify(baja.cuerpo)).toBe(201);
    expect(baja.cuerpo).toMatchObject({
      causa: 'faltante_de_inventario',
      inventarioId: inventario.id,
      activo: { cantidad: 2 },
    });
    const divisiones = await comoPropietario<{ causa: string; cantidad_separada: number }>(
      'select causa, cantidad_separada from activos_fijos.divisiones where activo_origen_id = $1',
      [sillas.id],
    );
    expect(divisiones).toEqual([{ causa: 'inventario', cantidad_separada: 2 }]);
    const despues = (await h.detalle(inventario.id)).propuestas;
    expect(despues.find((p: { activoId: string }) => p.activoId === sillas.id)).toBeUndefined();
    const otra = await h.cuenta.propietario.post(BAJAS, bajaPorFaltante(sillas.id, inventario.id, 1));
    expect(otra.cuerpo.error.codigo).toBe('faltante_no_propuesto');
  });

  it('un activo no encontrado se da de baja entero y las unidades de más de un grupo quedan como sobrante', async () => {
    const perdido = await h.activoEn(h.finca);
    const mesas = await h.activoEn(h.finca, { cantidad: 10 });
    const { cuerpo: inventario } = await h.abrir();
    await h.contar(inventario.id, { activoId: mesas.id, cantidadEncontrada: 12 });

    const cerrado = await h.cerrar(inventario.id);

    expect(cerrado.cuerpo.sobrantes).toEqual([
      expect.objectContaining({ descripcion: expect.stringContaining('2 unidades de más') }),
    ]);
    expect(cerrado.cuerpo.propuestas.find((p: { activoId: string }) => p.activoId === perdido.id)).toMatchObject({
      tipo: 'baja',
      cantidad: 1,
      divide: false,
    });
    const baja = await h.cuenta.propietario.post(BAJAS, bajaPorFaltante(perdido.id, inventario.id));
    expect(baja.estado, JSON.stringify(baja.cuerpo)).toBe(201);
  });

  it('la baja por faltante exige un inventario cerrado que la proponga', async () => {
    const tractor = await h.activoEn(h.finca);
    const { cuerpo: inventario } = await h.abrir();

    const sinInventario = await h.cuenta.propietario.post(BAJAS, {
      ...bajaPorFaltante(tractor.id, inventario.id),
      inventarioId: null,
    });
    const enCurso = await h.cuenta.propietario.post(BAJAS, bajaPorFaltante(tractor.id, inventario.id));

    expect([sinInventario.estado, sinInventario.cuerpo.error.codigo]).toEqual([400, 'baja_invalida']);
    expect([enCurso.estado, enCurso.cuerpo.error.codigo]).toEqual([422, 'faltante_no_propuesto']);
    await h.anular(inventario.id);
  });

  it('propone trasladar lo hallado en otra localidad y el traslado queda ligado al inventario', async () => {
    const movido = await h.activoEn(h.finca);
    const { cuerpo: inventario } = await h.abrir();
    await h.contar(inventario.id, {
      activoId: movido.id,
      resultado: 'en_otra_ubicacion',
      localidadEncontradaId: h.bodega,
    });
    const cerrado = await h.cerrar(inventario.id);
    expect(cerrado.cuerpo.propuestas.find((p: { activoId: string }) => p.activoId === movido.id)).toMatchObject({
      tipo: 'traslado',
      localidadDestinoId: h.bodega,
    });

    const aOtraParte = await h.cuenta.propietario.post(
      TRASLADOS,
      trasladoA(h.finca, [movido.id], { fecha: '2026-10-20', inventarioId: inventario.id }),
    );
    const hecho = await h.cuenta.propietario.post(
      TRASLADOS,
      trasladoA(h.bodega, [movido.id], { fecha: '2026-10-20', inventarioId: inventario.id }),
    );

    expect([aOtraParte.estado, aOtraParte.cuerpo.error.codigo]).toEqual([422, 'traslado_no_propuesto']);
    expect(hecho.estado, JSON.stringify(hecho.cuerpo)).toBe(201);
    const filas = await comoPropietario<{ inventario_id: string }>(
      'select inventario_id from activos_fijos.traslados where activo_id = $1 and inventario_id is not null',
      [movido.id],
    );
    expect(filas).toEqual([{ inventario_id: inventario.id }]);
    const despues = (await h.detalle(inventario.id)).propuestas;
    expect(despues.find((p: { activoId: string }) => p.activoId === movido.id)).toBeUndefined();
  });
});
