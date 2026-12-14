import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Operador } from '../modulos/core/compartido/aplicacion/operador.js';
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
const MODULO = 'ganaderia';
let e: EscenarioDeKardex;
let operador: Operador;

beforeAll(async () => {
  e = await prepararKardex(entorno, 'otromodulo');
  operador = await operadorDeLaCuenta(e.cuenta);
});

afterAll(async () => {
  expect(await cuadreDelKardex(e.cuenta.empresaId)).toEqual([]);
});

const nuevoId = () => crypto.randomUUID();
const documentoDe = async (id: string) => (await e.cuenta.propietario.get(`/api/inventarios/documentos/${id}`)).cuerpo;
const saldoFinal = async (articuloId: string) => (await kardexDe(e.cuenta.propietario, articuloId)).renglones.at(-1);

async function articuloConExistencia(cantidad = '100', costoTotal = '200.00'): Promise<string> {
  const articuloId = await crearArticulo(e.cuenta.propietario, e.referencias);
  const respuesta = await entrada(e.cuenta.propietario, {
    bodegaId: e.bodegaId,
    fecha: '2026-03-01',
    renglones: [{ articuloId, cantidad, costoTotal }],
  });
  expect(respuesta.estado).toBe(201);
  return articuloId;
}

/** Consume 5 libras con el concepto indicado (`null`: sin concepto de gasto). */
const consumirConConcepto = (articuloId: string, aplicacionId: string, conceptoDeGastoId: string | null) =>
  mediador.enviar(operador, 'inventarios.registrar_salida_para_otro_modulo', {
    origen: { modulo: MODULO, documentoId: aplicacionId },
    bodegaId: e.bodegaId,
    fecha: '2026-03-05',
    conceptoDeGastoId,
    renglones: [{ articuloId, cantidad: '5' }],
  });

const consumir = (articuloId: string, aplicacionId: string, cantidad: string) =>
  mediador.enviar(operador, 'inventarios.registrar_salida_para_otro_modulo', {
    origen: { modulo: MODULO, documentoId: aplicacionId },
    bodegaId: e.bodegaId,
    fecha: '2026-03-05',
    conceptoDeGastoId: e.referencias.conceptoDeGastoId,
    renglones: [{ articuloId, cantidad }],
  });

const anular = (aplicacionId: string) =>
  mediador.enviar(operador, 'inventarios.anular_documento_de_origen', {
    origen: { modulo: MODULO, documentoId: aplicacionId },
    clase: 'salida_por_consumo',
    motivo: 'La aplicación se anuló',
  });

describe('inventarios.registrar_salida_para_otro_modulo', () => {
  it('descarga al costo del método y deja una salida por consumo con destino otro_modulo y su origen', async () => {
    const articulo = await articuloConExistencia();
    const aplicacionId = nuevoId();

    const respuesta = await consumir(articulo, aplicacionId, '40');

    expect(respuesta).toMatchObject({ costoCentavos: 8000, porLinea: [{ articuloId: articulo, costoCentavos: 8000 }] });
    expect(await documentoDe(respuesta.documentoId)).toMatchObject({
      clase: 'salida_por_consumo',
      estado: 'vigente',
      destino: 'otro_modulo',
      conceptoDeGastoId: e.referencias.conceptoDeGastoId,
      moduloDeOrigen: MODULO,
      documentoDeOrigenId: aplicacionId,
    });
    expect((await saldoFinal(articulo)).saldoCantidad).toBe('60.0000');
  });

  it('repetir la orden, aun a la vez, deja una sola salida', async () => {
    const articulo = await articuloConExistencia();
    const aplicacionId = nuevoId();

    const respuestas = await Promise.all([
      consumir(articulo, aplicacionId, '10'),
      consumir(articulo, aplicacionId, '10'),
    ]);
    const otra = await consumir(articulo, aplicacionId, '10');

    expect(new Set([...respuestas, otra].map((r) => r.documentoId)).size).toBe(1);
    expect((await saldoFinal(articulo)).saldoCantidad).toBe('90.0000');
  });

  it('sin concepto de gasto toma el del artículo; con uno que no existe, no registra nada', async () => {
    const articulo = await articuloConExistencia();

    const sinConcepto = await consumirConConcepto(articulo, nuevoId(), null);
    const inexistente = nuevoId();
    await expect(consumirConConcepto(articulo, inexistente, nuevoId())).rejects.toMatchObject({
      codigo: 'no_encontrado',
    });

    expect((await documentoDe(sinConcepto.documentoId)).conceptoDeGastoId).toBe(e.referencias.conceptoDeGastoId);
    const filas = await comoPropietario(`select 1 from inventarios.documentos where documento_de_origen_id = $1`, [
      inexistente,
    ]);
    expect(filas).toHaveLength(0);
  });

  it('no deja la existencia negativa', async () => {
    const articulo = await articuloConExistencia('10', '20.00');

    await expect(consumir(articulo, nuevoId(), '11')).rejects.toMatchObject({ codigo: 'existencia_negativa' });
  });

  it('la salida manual no acepta el destino otro_modulo', async () => {
    const articulo = await articuloConExistencia();

    const respuesta = await e.cuenta.propietario.post('/api/inventarios/salidas', {
      fecha: '2026-03-05',
      bodegaId: e.bodegaId,
      destino: 'otro_modulo',
      conceptoDeGastoId: e.referencias.conceptoDeGastoId,
      localidadId: null,
      departamentoId: null,
      entregadoA: 'Pedro',
      observaciones: null,
      renglones: [{ articuloId: articulo, cantidad: '1', loteId: null, unidadId: null, costoTotal: null }],
    });

    expect(respuesta.estado).toBe(400);
  });
});

describe('anular la salida para otro módulo', () => {
  it('la ruta de Inventarios no la anula: es de otro módulo', async () => {
    const articulo = await articuloConExistencia();
    const salida = await consumir(articulo, nuevoId(), '10');

    const ruta = await e.cuenta.propietario.post(`/api/inventarios/salidas/${salida.documentoId}/anular`, {
      motivo: 'Intento',
    });

    expect(ruta.estado).toBe(422);
    expect(ruta.cuerpo.error.codigo).toBe('documento_de_otro_modulo');
    expect((await documentoDe(salida.documentoId)).estado).toBe('vigente');
  });

  it('por la orden del origen se anula, devuelve la existencia y deja el rastro en la auditoría', async () => {
    const articulo = await articuloConExistencia();
    const aplicacionId = nuevoId();
    const salida = await consumir(articulo, aplicacionId, '10');

    await anular(aplicacionId);

    expect((await documentoDe(salida.documentoId)).estado).toBe('anulado');
    expect((await saldoFinal(articulo)).saldoCantidad).toBe('100.0000');
    const auditoria = await comoPropietario<{ motivo: string }>(
      `select motivo from core.auditoria where recurso = 'inventarios.salidas' and accion = 'anular' and registro_id = $1`,
      [salida.documentoId],
    );
    expect(auditoria).toEqual([{ motivo: 'La aplicación se anuló' }]);
  });

  it('una orden de anular sin salida de ese origen no encuentra nada', async () => {
    await expect(anular(nuevoId())).rejects.toMatchObject({ codigo: 'no_encontrado' });
  });
});

describe('tablas', () => {
  it('la base exige el origen en la salida de otro módulo y lo prohíbe en la salida común', async () => {
    const filas = await comoPropietario<{ definicion: string }>(
      `select pg_get_constraintdef(oid) as definicion from pg_constraint
        where conrelid = 'inventarios.documentos'::regclass and conname = 'documentos_origen_segun_clase'`,
      [],
    );

    expect(filas[0]?.definicion).toContain('otro_modulo');
  });
});
