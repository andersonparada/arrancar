import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Operador } from '../modulos/core/compartido/aplicacion/operador.js';
import '../modulos/core/contratos/inventarios-perdidas.contratos.js';
import '../modulos/core/contratos/inventarios-produccion.contratos.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearArticulo, prepararKardex, salida, type EscenarioDeKardex } from './soporte/escenario-de-kardex.js';
import { operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';

const entorno = usarEntornoApi();
let e: EscenarioDeKardex;
let operador: Operador;

beforeAll(async () => {
  e = await prepararKardex(entorno, 'lotesdeproduccion');
  operador = await operadorDeLaCuenta(e.cuenta);
});

afterAll(async () => {
  expect(await cuadreDelKardex(e.cuenta.empresaId)).toEqual([]);
});

const conLotes = () =>
  crearArticulo(e.cuenta.propietario, e.referencias, { manejaLotes: true, manejaVencimiento: true });

const producir = (articuloId: string, codigo: string, fechas: { vence: string; fabricado?: string }) =>
  mediador.enviar(operador, 'inventarios.registrar_entrada_de_produccion', {
    origen: { modulo: 'produccion', documentoId: crypto.randomUUID() },
    bodegaId: e.bodegaId,
    fecha: '2026-03-05',
    renglones: [
      {
        articuloId,
        cantidad: '5',
        costoCentavos: 500,
        lote: { codigo, fechaDeVencimiento: fechas.vence, fechaDeFabricacion: fechas.fabricado ?? null },
      },
    ],
  });

const lotesDe = async (articuloId: string) =>
  (await e.cuenta.propietario.get(`/api/inventarios/articulos/${articuloId}/lotes`)).cuerpo as Array<{
    id: string;
    codigo: string;
    fechaDeVencimiento: string;
  }>;

const proponer = (fecha: string, renglones: Array<{ articuloId: string; cantidad: string }>) =>
  mediador.enviar(operador, 'inventarios.proponer_lotes', { bodegaId: e.bodegaId, fecha, renglones });

const producirSinLote = (articuloId: string, cantidad: string) =>
  mediador.enviar(operador, 'inventarios.registrar_entrada_de_produccion', {
    origen: { modulo: 'produccion', documentoId: crypto.randomUUID() },
    bodegaId: e.bodegaId,
    fecha: '2026-03-05',
    renglones: [{ articuloId, cantidad, costoCentavos: 1_000 }],
  });

const apartar = (articuloId: string, cantidad: string, loteId: string | null = null) =>
  mediador.enviar(operador, 'inventarios.registrar_perdida_de_produccion', {
    bodegaId: e.bodegaId,
    fecha: '2026-03-08',
    observaciones: 'Lote de producción n.º 1',
    lineas: [{ articuloId, loteId, cantidad, causa: 'sin_causa_exceptuada' }],
    puedeAprobar: false,
  });

describe('el lote de una entrada de producción', () => {
  it('nace con su vencimiento, y el mismo código con otra fecha se rechaza', async () => {
    const articulo = await conLotes();

    await producir(articulo, 'M-1', { vence: '2027-06-26', fabricado: '2026-03-05' });
    await producir(articulo, 'm-1', { vence: '2027-06-26' });

    expect(await lotesDe(articulo)).toMatchObject([{ codigo: 'M-1', fechaDeVencimiento: '2027-06-26' }]);
    await expect(producir(articulo, 'M-1', { vence: '2027-07-01' })).rejects.toMatchObject({ codigo: 'lote_invalido' });
  });
});

describe('inventarios.proponer_lotes', () => {
  it('propone primero el que vence antes, sin vencidos, y no repite lote en la misma venta', async () => {
    const articulo = await conLotes();
    await producir(articulo, 'VENCIDO', { vence: '2026-03-10' });
    await producir(articulo, 'TARDE', { vence: '2027-06-26' });
    await producir(articulo, 'ANTES', { vence: '2027-01-01' });
    const ids = new Map((await lotesDe(articulo)).map((lote) => [lote.codigo, lote.id]));

    const respuesta = await proponer('2026-03-11', [
      { articuloId: articulo, cantidad: '3' },
      { articuloId: articulo, cantidad: '4' },
      { articuloId: articulo, cantidad: '6' },
    ]);

    expect(respuesta.renglones).toEqual([
      { articuloId: articulo, lotes: [{ loteId: ids.get('ANTES'), cantidad: '3.0000' }], faltante: '0.0000' },
      {
        articuloId: articulo,
        lotes: [
          { loteId: ids.get('ANTES'), cantidad: '2.0000' },
          { loteId: ids.get('TARDE'), cantidad: '2.0000' },
        ],
        faltante: '0.0000',
      },
      { articuloId: articulo, lotes: [{ loteId: ids.get('TARDE'), cantidad: '3.0000' }], faltante: '3.0000' },
    ]);
  });

  it('el grupo al que le falta algo no descuenta nada para los renglones que siguen', async () => {
    const articulo = await crearArticulo(e.cuenta.propietario, e.referencias);
    await producirSinLote(articulo, '10');
    const de = (cantidad: string, grupo: string) => ({ articuloId: articulo, cantidad, grupo });

    const respuesta = await mediador.enviar(operador, 'inventarios.proponer_lotes', {
      ...{ bodegaId: e.bodegaId, fecha: '2026-03-11' },
      renglones: [de('4', 'primera'), de('5', 'corta'), de('5', 'corta'), de('6', 'ultima')],
    });

    expect(respuesta.renglones.map((r) => r.faltante)).toEqual(['0.0000', '0.0000', '4.0000', '0.0000']);
  });

  it('en un artículo sin lotes no cuenta con lo que una salida posterior ya usó', async () => {
    const articulo = await crearArticulo(e.cuenta.propietario, e.referencias);
    await producirSinLote(articulo, '10');
    const gasto = { bodegaId: e.bodegaId, fecha: '2026-03-20', renglones: [{ articuloId: articulo, cantidad: '7' }] };
    expect((await salida(e.cuenta.propietario, e, gasto)).estado).toBe(201);

    const respuesta = await proponer('2026-03-11', [{ articuloId: articulo, cantidad: '5' }]);

    expect(respuesta.renglones).toEqual([
      { articuloId: articulo, lotes: [{ loteId: null, cantidad: '3.0000' }], faltante: '2.0000' },
    ]);
  });

  it('se salta el lote apartado entero por una pérdida por aprobar y propone el siguiente', async () => {
    const articulo = await conLotes();
    await producir(articulo, 'APARTADO', { vence: '2027-01-01' });
    await producir(articulo, 'LIBRE', { vence: '2027-06-26' });
    const ids = new Map((await lotesDe(articulo)).map((lote) => [lote.codigo, lote.id]));
    expect((await apartar(articulo, '5', ids.get('APARTADO'))).estado).toBe('por_aprobar');

    const respuesta = await proponer('2026-03-11', [{ articuloId: articulo, cantidad: '5' }]);

    expect(respuesta.renglones).toEqual([
      { articuloId: articulo, lotes: [{ loteId: ids.get('LIBRE'), cantidad: '5.0000' }], faltante: '0.0000' },
    ]);
  });

  it('en un artículo sin lotes apartado en parte dice cuánto falta, aun con fecha anterior a lo apartado', async () => {
    const articulo = await crearArticulo(e.cuenta.propietario, e.referencias);
    await producirSinLote(articulo, '10');
    await apartar(articulo, '4');

    for (const fecha of ['2026-03-06', '2026-03-11']) {
      const respuesta = await proponer(fecha, [{ articuloId: articulo, cantidad: '8' }]);

      expect(respuesta.renglones).toEqual([
        { articuloId: articulo, lotes: [{ loteId: null, cantidad: '6.0000' }], faltante: '2.0000' },
      ]);
    }
  });
});
