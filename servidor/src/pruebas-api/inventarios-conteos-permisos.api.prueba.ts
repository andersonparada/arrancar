/**
 * Quién puede qué con el inventario físico (INV-10): permisos por acción, alcance por bodega, el aviso del cierre del
 * mes, la bodega que no se inactiva con un conteo en curso y la carrera entre abrir un conteo y un movimiento.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { revisarMes } from './soporte/escenario-de-cierres.js';
import {
  abrirConteo,
  anularConteo,
  cerrarConteo,
  CONTEOS,
  contar,
  prepararConteos,
  type EscenarioDeConteosApi,
} from './soporte/escenario-de-conteos.js';
import { entrada, type EscenarioDeKardex } from './soporte/escenario-de-kardex.js';
import { existenciasPorBodega } from './soporte/escenario-de-traslados.js';

const entorno = usarEntornoApi();
let a: EscenarioDeConteosApi;
let e: EscenarioDeKardex;
let aprobador: ClienteApi;
let soloCuenta: ClienteApi;
let sinBodega: ClienteApi;

const propietario = () => e.cuenta.propietario;
const codigo = (respuesta: { cuerpo: any }) => respuesta.cuerpo.error?.codigo;
const avisos = async () =>
  ((await revisarMes(propietario(), '2026-03-01')).cuerpo.hallazgos as Array<{ codigo: string; cantidad: number }>)
    .filter((hallazgo) => hallazgo.codigo === 'conteos_en_curso')
    .map((hallazgo) => hallazgo.cantidad);

beforeAll(async () => {
  a = await prepararConteos(entorno, 'conteosperm');
  ({ e, aprobador, soloCuenta, sinBodega } = a);
});

afterAll(async () => {
  expect(await cuadreDelKardex(e.cuenta.empresaId)).toEqual([]);
});

describe('permisos y bodegas', () => {
  it('abrir, contar, cerrar y anular exigen cada uno su permiso', async () => {
    const conteo = (await abrirConteo(propietario(), e.bodegaId)).cuerpo;

    expect((await abrirConteo(soloCuenta, e.bodegaId)).estado).toBe(403);
    expect((await abrirConteo(aprobador, e.bodegaId)).estado).toBe(403);
    expect((await cerrarConteo(soloCuenta, conteo.id, { confirmarNoContados: true })).estado).toBe(403);
    expect((await anularConteo(soloCuenta, conteo.id)).estado).toBe(403);
    expect((await contar(sinBodega, conteo.id, { articuloId: e.articuloId, contado: '1' })).estado).toBe(403);
    const contado = await contar(soloCuenta, conteo.id, { articuloId: e.articuloId, contado: '100' });
    expect(contado.estado, JSON.stringify(contado.cuerpo)).toBe(200);
    expect((await soloCuenta.get(`${CONTEOS}/${conteo.id}`)).estado).toBe(200);
    expect((await aprobador.get(`${CONTEOS}/${conteo.id}`)).estado).toBe(403);
    expect((await anularConteo(propietario(), conteo.id)).estado).toBe(200);
  });

  it('quien no tiene la bodega asignada no la abre ni ve sus conteos', async () => {
    const conteo = (await abrirConteo(propietario(), a.bodegaAjena)).cuerpo;

    expect((await abrirConteo(sinBodega, e.bodegaId)).estado).toBe(404);
    expect((await sinBodega.get(CONTEOS)).cuerpo).toEqual([]);
    expect((await sinBodega.get(`${CONTEOS}/${conteo.id}`)).estado).toBe(404);
    expect((await anularConteo(sinBodega, conteo.id)).estado).toBe(404);
    expect((await contar(soloCuenta, conteo.id, { articuloId: e.articuloId, contado: '1' })).estado).toBe(404);
    const visibles = (await soloCuenta.get(CONTEOS)).cuerpo as Array<{ bodegaId: string }>;
    expect(visibles.every((visible) => visible.bodegaId === e.bodegaId)).toBe(true);
    expect((await anularConteo(propietario(), conteo.id)).estado).toBe(200);
  });
});

describe('el cierre del mes y la bodega', () => {
  it('un conteo en curso avisa en la revisión del mes y deja de avisar al cerrarse o anularse', async () => {
    expect(await avisos()).toEqual([]);
    const uno = (await abrirConteo(propietario(), e.bodegaId)).cuerpo;
    const otro = (await abrirConteo(propietario(), a.bodegaAjena)).cuerpo;
    expect(await avisos()).toEqual([2]);

    await anularConteo(propietario(), otro.id);
    await cerrarConteo(propietario(), uno.id, { confirmarNoContados: true });

    expect(await avisos()).toEqual([]);
  });

  it('una bodega con un conteo en curso no se inactiva', async () => {
    const conteo = (await abrirConteo(propietario(), a.bodegaAjena)).cuerpo;
    const bodega = (await propietario().get(`/api/inventarios/bodegas/${a.bodegaAjena}`)).cuerpo;
    const inactiva = { ...bodega, activo: false };

    const intento = await propietario().put(`/api/inventarios/bodegas/${a.bodegaAjena}`, inactiva);
    await anularConteo(propietario(), conteo.id);
    const despues = await propietario().put(`/api/inventarios/bodegas/${a.bodegaAjena}`, inactiva);

    expect([intento.estado, codigo(intento)]).toEqual([422, 'bodega_con_conteo_en_curso']);
    expect(despues.estado).toBe(200);
  });
});

describe('abrir un conteo mientras llega un movimiento', () => {
  it('la teórica incluye la entrada que llegó antes, y la que llegó después se rechaza', async () => {
    const bodegaId = e.bodegaId;
    const lb = async () => (await existenciasPorBodega(propietario(), e.articuloId))[bodegaId];
    const antes = Number(await lb());
    const unaEntrada = () =>
      entrada(propietario(), {
        bodegaId,
        fecha: '2026-03-02',
        renglones: [{ articuloId: e.articuloId, cantidad: '10', costoTotal: '20.00' }],
      });

    const [conteo, movimiento] = await Promise.all([abrirConteo(propietario(), bodegaId), unaEntrada()]);

    expect(conteo.estado, JSON.stringify(conteo.cuerpo)).toBe(201);
    const teorica = Number(conteo.cuerpo.lineas.find((l: any) => l.articuloId === e.articuloId).existenciaTeorica);
    if (movimiento.estado === 201) expect(teorica).toBe(antes + 10);
    else expect([movimiento.estado, codigo(movimiento)]).toEqual([422, 'bodega_en_conteo']);
    if (movimiento.estado !== 201) expect(teorica).toBe(antes);
    expect(Number(await lb())).toBe(movimiento.estado === 201 ? antes + 10 : antes);
    await anularConteo(propietario(), conteo.cuerpo.id);
  });
});
