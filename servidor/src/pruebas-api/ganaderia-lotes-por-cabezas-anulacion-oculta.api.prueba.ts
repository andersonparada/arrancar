import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { EscenarioDeLotesPorCabezas, LOTES } from './soporte/escenario-de-lotes-por-cabezas.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
const e = new EscenarioDeLotesPorCabezas(entorno);
const TRASLADOS = '/api/ganaderia/traslados';
const motivo = { motivo: 'Anotado por error' };

beforeAll(async () => {
  await e.preparar('Cabezas ocultas', 'duenocabezasocultas');
  e.publicarPermisos();
});

const conCabezas = async (cabezas: number): Promise<string> => {
  const lote = await e.lote();
  await e.entrada(lote, { cabezas });
  return lote;
};

const libro = async (lote: string) => (await e.propietario.get(`${LOTES}/${lote}/movimientos`)).cuerpo;
const saldos = async (lote: string) => (await libro(lote)).saldos;

const trasladar = (loteId: string, cambios: Record<string, unknown> = {}) =>
  e.propietario.post(TRASLADOS, {
    fecha: '2026-03-10',
    loteId,
    localidadDeDestinoId: e.otraFinca,
    claveDeCaptura: randomUUID(),
    ...cambios,
  });

const pasar = (origen: string, destino: string, cabezas: number) =>
  e.propietario.post(`${LOTES}/${origen}/pasos`, {
    loteDestinoId: destino,
    categoria: 'oveja',
    cabezas,
    fecha: '2026-03-01',
    claveDeCaptura: randomUUID(),
  });

describe('anular con un lote en una finca que no se ve', () => {
  let limitado: ClienteApi;
  let terceraFinca = '';

  beforeAll(async () => {
    terceraFinca = await crearLocalidadDePrueba(e.propietario, 'CAB-OCULTA');
    limitado = await crearUsuarioConPermisos(entorno, e.cuenta, {
      nombres: 'Capataz',
      apellidos: 'Dosfincas',
      permisos: [
        'ganaderia.lotes.ver',
        'ganaderia.lotes.anular',
        'ganaderia.traslados.ver',
        'ganaderia.traslados.anular',
        'ganaderia.ventas.ver',
        'ganaderia.ventas.anular',
        'ganaderia.compras.ver',
        'ganaderia.compras.anular',
      ],
    });
    const { usuario } = (await limitado.get('/api/sesion')).cuerpo;
    const localidadIds = [e.finca, e.otraFinca];
    const acceso = await e.propietario.put(`/api/empresas/localidades/accesos/${usuario.id}`, { localidadIds });
    expect(acceso.estado).toBe(200);
  });

  const anularComoLimitado = (ruta: string) => limitado.post(`/api/ganaderia/${ruta}/anulacion`, motivo);
  const aLaOculta = async (lote: string) => {
    const respuesta = await trasladar(lote, { fecha: '2026-03-20', localidadDeDestinoId: terceraFinca });
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  };

  it.each(['destino', 'origen'])('no anula a medias un traslado parcial si se fue el lote de %s', async (cual) => {
    const [origen, destino] = [await conCabezas(100), await e.lote({ localidadId: e.otraFinca })];
    const parte = { loteDeDestinoId: destino, lineas: [{ categoria: 'oveja', cabezas: 30 }] };
    const traslado = await trasladar(origen, parte);
    await aLaOculta(cual === 'destino' ? destino : origen);

    const anulado = await anularComoLimitado(`traslados/${traslado.cuerpo.traslado.id}`);

    expect(anulado.cuerpo.error?.codigo, JSON.stringify(anulado.cuerpo)).toBe('lote_fuera_de_la_vista');
    expect(await saldos(origen)).toEqual([{ categoria: 'oveja', cabezas: 70 }]);
    expect(await saldos(destino)).toEqual([{ categoria: 'oveja', cabezas: 30 }]);
  });

  it('dice lo mismo si ya no se ve ninguno de sus lotes', async () => {
    const lote = await conCabezas(12);
    const traslado = await trasladar(lote);
    await aLaOculta(lote);

    const anulado = await anularComoLimitado(`traslados/${traslado.cuerpo.traslado.id}`);

    expect(anulado.cuerpo.error?.codigo, JSON.stringify(anulado.cuerpo)).toBe('lote_fuera_de_la_vista');
  });

  it('no anula a medias un paso si el lote que recibió se fue', async () => {
    const [origen, destino] = [await conCabezas(100), await e.lote()];
    await pasar(origen, destino, 40);
    await aLaOculta(destino);
    const salida = (await libro(origen)).movimientos.find((m: { tipo: string }) => m.tipo === 'paso_salida');

    const anulado = await anularComoLimitado(`movimientos-de-lote/${salida.id}`);

    expect(anulado.cuerpo.error?.codigo, JSON.stringify(anulado.cuerpo)).toBe('lote_fuera_de_la_vista');
    expect(await saldos(origen)).toEqual([{ categoria: 'oveja', cabezas: 60 }]);
  });

  const documento = (ruta: string, lineasDeLote: Record<string, unknown>[], cambios: Record<string, unknown>) =>
    e.propietario.post(`/api/ganaderia/${ruta}`, {
      claveDeCaptura: randomUUID(),
      fecha: '2026-03-01',
      lineasDeLote,
      ...cambios,
    });
  const linea = (loteId: string, cabezas: number) => ({ loteId, categoria: 'oveja', cabezas });

  it.each([1, 2])('no anula a medias una venta de %i lote(s) si uno se fue', async (cuantos) => {
    const lotes = [await conCabezas(100), await conCabezas(100)].slice(0, cuantos);
    const lineas = lotes.map((lote) => linea(lote, 20));
    const venta = await documento('ventas', lineas, { cliente: 'Coyote' });
    expect(venta.estado, JSON.stringify(venta.cuerpo)).toBe(201);
    await aLaOculta(lotes[0]!);

    const anulada = await anularComoLimitado(`ventas/${venta.cuerpo.venta.id}`);

    expect(anulada.cuerpo.error?.codigo, JSON.stringify(anulada.cuerpo)).toBe('lote_fuera_de_la_vista');
    for (const lote of lotes) expect(await saldos(lote)).toEqual([{ categoria: 'oveja', cabezas: 80 }]);
  });

  it('no anula a medias una compra de dos lotes si uno se fue', async () => {
    const lotes = [await e.lote(), await e.lote()];
    const lineas = lotes.map((lote) => ({ ...linea(lote, 30), pesoTotalKg: null }));
    const compra = await documento('compras', lineas, { localidadId: e.finca, proveedor: 'Vecino' });
    expect(compra.estado, JSON.stringify(compra.cuerpo)).toBe(201);
    await aLaOculta(lotes[0]!);

    const anulada = await anularComoLimitado(`compras/${compra.cuerpo.compra.id}`);

    expect(anulada.cuerpo.error?.codigo, JSON.stringify(anulada.cuerpo)).toBe('lote_fuera_de_la_vista');
    for (const lote of lotes) expect(await saldos(lote)).toEqual([{ categoria: 'oveja', cabezas: 30 }]);
  });
});
