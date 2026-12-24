/**
 * El inventario contable por tipo contra el kardex, con la base real (CT-INV-b): artículos que cambian de tipo, fletes,
 * rebajas, devoluciones, anulaciones y varios movimientos el mismo día; y un recálculo de varios documentos que no se
 * duplica.
 */
import { randomUUID } from 'node:crypto';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import type { Operador } from '../modulos/core/compartido/aplicacion/operador.js';
import '../modulos/core/contratos/inventarios.contratos.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { datosDeArticulo } from './inventarios.soporte.js';
import { partidasDelOrigen, saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { exigirCuadrePorTipo } from './soporte/cuadre-por-tipo.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { haceDias } from './soporte/escenario-de-documentos.js';
import {
  enlazar,
  prepararHechosDeInventarios,
  type EscenarioDeHechosDeInventarios,
} from './soporte/escenario-de-hechos-de-inventarios.js';
import { crearArticulo, entrada, salida } from './soporte/escenario-de-kardex.js';
import { comprar, costoAdicional, devolver, nota, rebajar } from './soporte/escenario-de-notas.js';
import { operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';

const entorno = usarEntornoApi();
let h: EscenarioDeHechosDeInventarios;
let operador: Operador;
let cuentasPorTipo: Record<string, string>;

beforeAll(async () => {
  h = await prepararHechosDeInventarios(entorno, 'hechosinvtipos');
  operador = await operadorDeLaCuenta(h.e.cuenta);
  const cuenta = await h.propietario.post('/api/contabilidad/cuentas', {
    ...{ codigo: '1.9', nombre: 'Suministros', rubro: 'inventarios', esDeDetalle: true, claseDeFlujo: 'operacion' },
    ...{ naturaleza: 'deudora', tipo: 'balance' },
  });
  ok(cuenta);
  const suministros = cuenta.cuerpo.id as string;
  ok(await enlazar(h.propietario, 'inventario', { cuentaId: suministros, llave: 'suministros' }), 200);
  cuentasPorTipo = { mercaderia: h.cuentas.inventario, suministros };
});

/** El mayor igual al kardex, por tipo y en cada corte, sin hechos con error. */
async function exigirCuadre(): Promise<void> {
  expect(await h.hechosConError()).toEqual([]);
  await exigirCuadrePorTipo(h.e.cuenta.empresaId, cuentasPorTipo);
}

const ok = (respuesta: { estado: number; cuerpo: unknown }, estado = 201) =>
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(estado);

const articuloNuevo = () => crearArticulo(h.propietario, h.e.referencias);

async function entrar(articuloId: string, [cantidad, costoTotal]: [string, string], dias: number): Promise<void> {
  const renglones = [{ articuloId, cantidad, costoTotal }];
  ok(await entrada(h.propietario, { bodegaId: h.e.bodegaId, fecha: haceDias(dias), causa: 'otra', renglones }));
}

async function sacar(articuloId: string, cantidad: string, dias: number): Promise<string> {
  const renglones = [{ articuloId, cantidad }];
  const respuesta = await salida(h.propietario, h.e, { bodegaId: h.e.bodegaId, fecha: haceDias(dias), renglones });
  ok(respuesta);
  return respuesta.cuerpo.id as string;
}

async function cambiarTipo(articuloId: string, tipoDeInventario = 'suministros'): Promise<void> {
  const ruta = `/api/inventarios/articulos/${articuloId}`;
  const { codigo, nombre } = (await h.propietario.get(ruta)).cuerpo;
  const datos = datosDeArticulo(h.e.referencias, { codigo, nombre });
  ok(await h.propietario.put(ruta, { ...datos, tipoDeInventario }), 200);
}

const anularSalida = async (id: string) =>
  ok(await h.propietario.post(`/api/inventarios/salidas/${id}/anular`, { motivo: 'Mal' }), 200);

const saldo = (tipo: 'mercaderia' | 'suministros') => saldoDeLaCuenta(cuentasPorTipo[tipo]!);

describe('anular o registrar con el tipo cambiado', () => {
  afterEach(exigirCuadre);

  it('con existencia del tipo nuevo arrastra, y el mismo día: vender todo, cambiar y comprar', async () => {
    const articuloId = await articuloNuevo();
    await entrar(articuloId, ['10', '100.00'], 8);
    const salidaId = await sacar(articuloId, '10', 6);
    await cambiarTipo(articuloId);
    await entrar(articuloId, ['5', '60.00'], 6);

    await anularSalida(salidaId);
  });

  it('lo que ordenó otro módulo se anula siempre, aun sin existencias', async () => {
    const articuloId = await articuloNuevo();
    await entrar(articuloId, ['10', '100.00'], 8);
    const origen = { modulo: 'ganaderia', documentoId: randomUUID() };
    await mediador.enviar(operador, 'inventarios.registrar_salida_para_otro_modulo', {
      origen,
      bodegaId: h.e.bodegaId,
      fecha: haceDias(6),
      conceptoDeGastoId: h.e.referencias.conceptoDeGastoId,
      renglones: [{ articuloId, cantidad: '10' }],
    });
    await cambiarTipo(articuloId);

    await mediador.enviar(operador, 'inventarios.anular_documento_de_origen', {
      origen,
      clase: 'salida_por_consumo',
      motivo: 'La aplicación se anuló',
    });
  });

  it('un registro con fecha anterior al cambio también arrastra', async () => {
    const articuloId = await articuloNuevo();
    await entrar(articuloId, ['10', '100.00'], 9);
    await sacar(articuloId, '10', 8);
    await cambiarTipo(articuloId);
    await entrar(articuloId, ['5', '60.00'], 4);

    await entrar(articuloId, ['10', '300.00'], 9);
  });

  it('un flete sobre la entrada vieja va al tipo del propio flete, y anularlo lo deshace', async () => {
    const articuloId = await articuloNuevo();
    const compra = await comprar(h.e, articuloId, { cantidad: '10', costo: 100, dias: 20 });
    const salidaId = await sacar(articuloId, '10', 15);
    await cambiarTipo(articuloId);
    await entrar(articuloId, ['5', '60.00'], 10);
    await anularSalida(salidaId);
    const antes = await saldo('suministros');

    // El único movimiento posterior es el de valor.
    const flete = await costoAdicional(h.e, { entradaIds: [compra.entradaId], monto: '50.00' });
    ok(flete);
    expect((await saldo('suministros')) - antes).toBe(5_000);
    ok(await h.propietario.post(`/api/inventarios/costos-adicionales/${flete.cuerpo.id}/anular`, { motivo: 'X' }), 200);
    expect(await saldo('suministros')).toBe(antes);
  });

  it('rebaja y devolución a proveedor después del cambio', async () => {
    const articuloId = await articuloNuevo();
    const compra = await comprar(h.e, articuloId, { cantidad: '10', costo: 100, dias: 20 });
    await sacar(articuloId, '10', 15);
    await cambiarTipo(articuloId);
    await entrar(articuloId, ['5', '60.00'], 12);
    const rebaja = await nota(h.e, compra.documentoId, 10);
    // Las notas son de hoy: lo que las usa no puede quedar antes que ellas (CT-ORI-m, H8, «Fecha»).
    ok(await rebajar(h.e, { lineaId: rebaja.lineaIds[0]!, monto: '10.00', dias: 0 }));
    const devolucion = await nota(h.e, compra.documentoId, 20);

    const devuelta = { lineaId: devolucion.lineaIds[0]!, entradaId: compra.entradaId, cantidad: '2', dias: 0 };
    ok(await devolver(h.e, devuelta));
    // Una entrada atrasada recalcula todo lo anterior, devolución incluida.
    await entrar(articuloId, ['10', '300.00'], 18);
  });
});

describe('un recálculo que toca varios documentos', () => {
  const partidasDe = (documentoId: string) => partidasDelOrigen('inventarios.documentos', documentoId);

  it('una partida por documento; anular uno deshace solo lo suyo y reprocesar no duplica', async () => {
    const articuloId = await articuloNuevo();
    await entrar(articuloId, ['30', '300.00'], 20);
    const salidas = [await sacar(articuloId, '5', 12), await sacar(articuloId, '5', 11)];
    salidas.push(await sacar(articuloId, '5', 10));
    await entrar(articuloId, ['30', '900.00'], 15);
    expect(await Promise.all(salidas.map(partidasDe))).toEqual([2, 2, 2]);

    await anularSalida(salidas[1]!);
    expect(await Promise.all(salidas.map(partidasDe))).toEqual([2, 0, 2]);
    ok(await h.propietario.post('/api/contabilidad/hechos/reprocesar', {}), 200);
    expect(await Promise.all(salidas.map(partidasDe))).toEqual([2, 0, 2]);
    await exigirCuadre();
  });

  it('la salida de Cultivos no lleva partida de Inventarios; la propia, una sola', async () => {
    const articuloId = await articuloNuevo();
    await entrar(articuloId, ['30', '300.00'], 20);
    const propia = await sacar(articuloId, '5', 10);
    const deCultivos = await mediador.enviar(operador, 'inventarios.registrar_salida_para_otro_modulo', {
      origen: { modulo: 'cultivos', documentoId: randomUUID() },
      bodegaId: h.e.bodegaId,
      fecha: haceDias(10),
      conceptoDeGastoId: null,
      renglones: [{ articuloId, cantidad: '5' }],
    });
    const antes = await partidasDe(deCultivos.documentoId);
    const inventario = await saldo('mercaderia');

    await entrar(articuloId, ['30', '900.00'], 15);

    expect(await partidasDe(deCultivos.documentoId)).toBe(antes);
    expect(await partidasDe(propia)).toBe(2);
    // Lo de Cultivos lo asienta su módulo, que aquí no está: por esa diferencia el mayor no se compara con el kardex.
    expect((await saldo('mercaderia')) - inventario).toBe(90_000 - 5_000);
  });
});
