import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Operador } from '../modulos/core/compartido/aplicacion/operador.js';
import '../modulos/core/contratos/inventarios-produccion.contratos.js';
import '../modulos/core/contratos/inventarios.contratos.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  crearArticulo,
  entrada,
  kardexDe,
  prepararKardex,
  type EscenarioDeKardex,
} from './soporte/escenario-de-kardex.js';
import { operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';

const entorno = usarEntornoApi();
const MODULO = 'cultivos';
let e: EscenarioDeKardex;
let operador: Operador;

beforeAll(async () => {
  e = await prepararKardex(entorno, 'ordenesdeproduccion');
  operador = await operadorDeLaCuenta(e.cuenta);
});

afterAll(async () => {
  expect(await cuadreDelKardex(e.cuenta.empresaId)).toEqual([]);
});

const articuloNuevo = () => crearArticulo(e.cuenta.propietario, e.referencias);
const nuevoId = () => crypto.randomUUID();
const documentoDe = async (id: string) => (await e.cuenta.propietario.get(`/api/inventarios/documentos/${id}`)).cuerpo;
const saldoFinal = async (articuloId: string) => (await kardexDe(e.cuenta.propietario, articuloId)).renglones.at(-1);

const comprar = async (articuloId: string, fecha: string, [cantidad, costoTotal]: [string, string]) => {
  const respuesta = await entrada(e.cuenta.propietario, {
    bodegaId: e.bodegaId,
    fecha,
    renglones: [{ articuloId, cantidad, costoTotal }],
  });
  expect(respuesta.estado).toBe(201);
};

const consumir = (articuloId: string, origenId: string, cantidad: string) =>
  mediador.enviar(operador, 'inventarios.registrar_salida_a_produccion', {
    origen: { modulo: MODULO, documentoId: origenId },
    bodegaId: e.bodegaId,
    fecha: '2026-03-05',
    renglones: [{ articuloId, cantidad }],
  });

const producir = (articuloId: string, origenId: string, [cantidad, costoCentavos]: [string, number]) =>
  mediador.enviar(operador, 'inventarios.registrar_entrada_de_produccion', {
    origen: { modulo: MODULO, documentoId: origenId },
    bodegaId: e.bodegaId,
    fecha: '2026-03-05',
    renglones: [{ articuloId, cantidad, costoCentavos }],
  });

const anular = (clase: 'salida_a_produccion' | 'entrada_de_produccion', documentoId: string) =>
  mediador.enviar(operador, 'inventarios.anular_documento_de_origen', {
    origen: { modulo: MODULO, documentoId },
    clase,
    motivo: 'El origen se anuló',
  });

describe('inventarios.registrar_salida_a_produccion', () => {
  it('descarga al costo del método, queda ligada a su origen y responde el costo por línea', async () => {
    const articulo = await articuloNuevo();
    await comprar(articulo, '2026-03-01', ['100', '200.00']);
    const origenId = nuevoId();

    const respuesta = await consumir(articulo, origenId, '40');

    expect(respuesta).toMatchObject({ costoCentavos: 8000, porLinea: [{ articuloId: articulo, costoCentavos: 8000 }] });
    expect(await documentoDe(respuesta.documentoId)).toMatchObject({
      clase: 'salida_a_produccion',
      estado: 'vigente',
      moduloDeOrigen: MODULO,
      documentoDeOrigenId: origenId,
      destino: null,
    });
  });

  it('repetir la orden, aun a la vez, deja una sola salida', async () => {
    const articulo = await articuloNuevo();
    await comprar(articulo, '2026-03-01', ['100', '200.00']);
    const origenId = nuevoId();

    const respuestas = await Promise.all([
      consumir(articulo, origenId, '10'),
      consumir(articulo, origenId, '10'),
      consumir(articulo, origenId, '10'),
    ]);

    expect(new Set(respuestas.map((r) => r.documentoId)).size).toBe(1);
    expect((await saldoFinal(articulo)).saldoCantidad).toBe('90.0000');
  });

  it('no deja la existencia negativa ni nada a medias', async () => {
    const articulo = await articuloNuevo();
    await comprar(articulo, '2026-03-01', ['10', '20.00']);
    const origenId = nuevoId();

    await expect(consumir(articulo, origenId, '11')).rejects.toMatchObject({ codigo: 'existencia_negativa' });

    const filas = await comoPropietario(`select 1 from inventarios.documentos where documento_de_origen_id = $1`, [
      origenId,
    ]);
    expect(filas).toHaveLength(0);
  });
});

describe('inventarios.registrar_entrada_de_produccion', () => {
  it('entra al costo fijo del origen y es idempotente aun a la vez', async () => {
    const articulo = await articuloNuevo();
    const origenId = nuevoId();

    const respuestas = await Promise.all([
      producir(articulo, origenId, ['50', 12_345]),
      producir(articulo, origenId, ['50', 12_345]),
    ]);

    expect(new Set(respuestas.map((r) => r.documentoId)).size).toBe(1);
    expect(respuestas[0]).toMatchObject({ costoCentavos: 12_345 });
    expect(await documentoDe(respuestas[0]!.documentoId)).toMatchObject({
      clase: 'entrada_de_produccion',
      moduloDeOrigen: MODULO,
      documentoDeOrigenId: origenId,
      causa: null,
    });
    expect(await saldoFinal(articulo)).toMatchObject({ saldoCantidad: '50.0000', saldoValor: '123.45' });
  });

  it('rechaza un costo negativo o fraccionario', async () => {
    const articulo = await articuloNuevo();

    await expect(producir(articulo, nuevoId(), ['5', -1])).rejects.toMatchObject({ codigo: 'documento_invalido' });
    await expect(producir(articulo, nuevoId(), ['5', 1.5])).rejects.toMatchObject({ codigo: 'documento_invalido' });
  });
});

describe('anular desde el origen (A-14)', () => {
  it('la ruta de Inventarios no anula estos documentos', async () => {
    const articulo = await articuloNuevo();
    const produccion = await producir(articulo, nuevoId(), ['5', 1_000]);

    const ruta = await e.cuenta.propietario.post(`/api/inventarios/entradas/${produccion.documentoId}/anular`, {
      motivo: 'Intento',
    });

    expect(ruta.estado).toBe(404);
    expect((await documentoDe(produccion.documentoId)).estado).toBe('vigente');
  });

  it('por la orden del origen se anulan y dejan el rastro en la auditoría', async () => {
    const articulo = await articuloNuevo();
    const origenId = nuevoId();
    const produccion = await producir(articulo, origenId, ['5', 1_000]);

    await anular('entrada_de_produccion', origenId);

    expect((await documentoDe(produccion.documentoId)).estado).toBe('anulado');
    expect((await kardexDe(e.cuenta.propietario, articulo)).renglones).toEqual([]);
    const auditoria = await comoPropietario<{ motivo: string }>(
      `select motivo from core.auditoria where recurso = 'inventarios.entradas-de-produccion' and accion = 'anular' and registro_id = $1`,
      [produccion.documentoId],
    );
    expect(auditoria).toEqual([{ motivo: 'El origen se anuló' }]);
  });

  it('no anula la entrada si lo producido ya se gastó', async () => {
    const articulo = await articuloNuevo();
    const cosechaId = nuevoId();
    await producir(articulo, cosechaId, ['5', 1_000]);
    await consumir(articulo, nuevoId(), '5');

    await expect(anular('entrada_de_produccion', cosechaId)).rejects.toMatchObject({ codigo: 'existencia_negativa' });
  });
});
