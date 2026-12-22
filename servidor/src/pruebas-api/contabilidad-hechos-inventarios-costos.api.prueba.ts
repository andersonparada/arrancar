/**
 * El costo que cambia después (CT-INV-b): un costo adicional con parte ya consumida, el recálculo de un registro con
 * fecha anterior y la anulación con el tipo cambiado, hasta las cuentas, con la base real.
 */
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { datosDeArticulo } from './inventarios.soporte.js';
import { comoAplicacion } from './soporte/consultas-de-aplicacion.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { haceDias } from './soporte/escenario-de-documentos.js';
import {
  prepararHechosDeInventarios,
  type EscenarioDeHechosDeInventarios,
} from './soporte/escenario-de-hechos-de-inventarios.js';
import { crearArticulo, entrada, salida } from './soporte/escenario-de-kardex.js';
import { comprar, costoAdicional } from './soporte/escenario-de-notas.js';

const entorno = usarEntornoApi();
let h: EscenarioDeHechosDeInventarios;

beforeAll(async () => {
  h = await prepararHechosDeInventarios(entorno, 'hechosinvcostos');
});

const ok = (respuesta: { estado: number; cuerpo: unknown }, estado = 201) =>
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(estado);

const articuloNuevo = () => crearArticulo(h.propietario, h.e.referencias);

const sacarCantidad = async (articuloId: string, cantidad: string, dias: number) => {
  const respuesta = await salida(h.propietario, h.e, {
    bodegaId: h.e.bodegaId,
    fecha: haceDias(dias),
    renglones: [{ articuloId, cantidad }],
  });
  ok(respuesta);
  return respuesta.cuerpo.id as string;
};

describe('un costo adicional con parte ya consumida', () => {
  it('lo absorbido va al inventario, lo consumido a su gasto, y anularlo deja todo como estaba', async () => {
    const articuloId = await articuloNuevo();
    const compra = await comprar(h.e, articuloId, { cantidad: '10', costo: 1000 });
    await sacarCantidad(articuloId, '5', 6);
    let flete = '';

    const cambios = await h.cambios(['inventario', 'gasto', 'puente'], async () => {
      const respuesta = await costoAdicional(h.e, { entradaIds: [compra.entradaId], monto: '100.00' });
      ok(respuesta);
      flete = respuesta.cuerpo.id as string;
    });

    expect(cambios).toEqual([5_000, 5_000, -10_000]);
    const deshecho = await h.cambios(['inventario', 'gasto', 'puente'], async () => {
      ok(await h.propietario.post(`/api/inventarios/costos-adicionales/${flete}/anular`, { motivo: 'Mal' }), 200);
    });
    expect(deshecho).toEqual([-5_000, -5_000, 10_000]);
    expect(await h.hechosConError()).toEqual([]);
  });
});

describe('un registro con fecha anterior', () => {
  it('corrige la salida ya contabilizada y el inventario queda como el kardex', async () => {
    const articuloId = await articuloNuevo();
    const antes = await saldoDeLaCuenta(h.cuentas.inventario);
    ok(await entradaDe(articuloId, { cantidad: '10', costoTotal: '100.00', dias: 20 }));
    await sacarCantidad(articuloId, '5', 10);

    ok(await entradaDe(articuloId, { cantidad: '10', costoTotal: '300.00', dias: 15 }));

    const kardex = (await h.propietario.get(`/api/inventarios/articulos/${articuloId}/kardex`)).cuerpo;
    const saldo = Math.round(Number(kardex.renglones.at(-1).saldoValor) * 100);
    expect((await saldoDeLaCuenta(h.cuentas.inventario)) - antes).toBe(saldo);
  });
});

function entradaDe(articuloId: string, datos: { cantidad: string; costoTotal: string; dias: number }) {
  const { cantidad, costoTotal, dias } = datos;
  return entrada(h.propietario, {
    bodegaId: h.e.bodegaId,
    fecha: haceDias(dias),
    causa: 'otra',
    renglones: [{ articuloId, cantidad, costoTotal }],
  });
}

describe('anular después de cambiar el tipo del artículo', () => {
  const cambiarTipo = async (articuloId: string, tipoDeInventario: string) => {
    const { cuerpo } = await h.propietario.get(`/api/inventarios/articulos/${articuloId}`);
    const respuesta = await h.propietario.put(`/api/inventarios/articulos/${articuloId}`, {
      ...datosDeArticulo(h.e.referencias, { codigo: cuerpo.codigo, nombre: cuerpo.nombre }),
      tipoDeInventario,
    });
    ok(respuesta, 200);
  };
  const anular = (salidaId: string) =>
    h.propietario.post(`/api/inventarios/salidas/${salidaId}/anular`, { motivo: 'Mal' });

  it('sin existencias se rechaza; con existencia del tipo nuevo se permite y arrastra el valor', async () => {
    const articuloId = await articuloNuevo();
    ok(await entradaDe(articuloId, { cantidad: '10', costoTotal: '100.00', dias: 20 }));
    const salidaId = await sacarCantidad(articuloId, '10', 10);
    await cambiarTipo(articuloId, 'suministros');

    const enCero = await anular(salidaId);
    expect([enCero.estado, enCero.cuerpo.error?.codigo]).toEqual([409, 'tipo_de_inventario_distinto']);

    ok(await entradaDe(articuloId, { cantidad: '5', costoTotal: '60.00', dias: 5 }));
    ok(await anular(salidaId), 200);
    const arrastre = await comoPropietario<{ total: string }>(
      `select sum(l.debe) as total from contabilidad.partidas p
         join contabilidad.lineas_de_partida l on l.partida_id = p.id
        where p.empresa_id = $1 and p.origen_modulo = 'inventarios.recalculos'`,
      [h.e.cuenta.empresaId],
    );
    expect(Number(arrastre[0]!.total ?? 0)).toBe(100);
  });
});

describe('seguridad del desglose por salida', () => {
  it('otra empresa no ve las filas ni los destinos', async () => {
    const [fila] = await comoPropietario<{ id: string }>(
      'select movimiento_de_salida_id as id from inventarios.repartos_por_salida where empresa_id = $1 limit 1',
      [h.e.cuenta.empresaId],
    );
    const consultas = [
      { sql: 'select 1 from inventarios.repartos_por_salida', parametros: [] },
      { sql: 'select 1 from inventarios.destinos_de_movimientos($1::uuid[])', parametros: [[fila!.id]] },
    ];
    const ajena = { cuentaId: h.e.cuenta.cuentaId, empresaId: randomUUID() };
    const propia = { cuentaId: h.e.cuenta.cuentaId, empresaId: h.e.cuenta.empresaId };

    for (const consulta of consultas) expect(await comoAplicacion(ajena, consulta)).toEqual([]);
    expect(await comoAplicacion(propia, consultas[1]!)).toHaveLength(1);
  });
});
