/** La parte de un costo adicional que toca una obra llega al activo en construcción y se anula con él (CT-INV-b §8). */
import { beforeAll, describe, expect, it } from 'vitest';
import { AVISOS_DE_OBRA_EN_USO } from '../modulos/inventarios/dominio/aviso-de-obra-en-uso.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { claseDe, datosDeActivo } from './soporte/escenario-de-activos.js';
import { haceDias } from './soporte/escenario-de-documentos.js';
import {
  prepararHechosDeInventarios,
  type EscenarioDeHechosDeInventarios,
} from './soporte/escenario-de-hechos-de-inventarios.js';
import { crearArticulo, crearBodega, entrada, salida } from './soporte/escenario-de-kardex.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { comprar, costoAdicional, nota, rebajar } from './soporte/escenario-de-notas.js';

const entorno = usarEntornoApi();
const ACTIVOS = '/api/activos-fijos/activos';
let h: EscenarioDeHechosDeInventarios;
let claseId: string;

beforeAll(async () => {
  h = await prepararHechosDeInventarios(entorno, 'costoenobra', { modulosExtra: ['activos-fijos'] });
  claseId = await claseDe(h.e.cuenta, 'Vehículos');
});

const ok = (respuesta: { estado: number; cuerpo: unknown }, estado = 201) =>
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(estado);

/** Diez libras de Q1,000 recibidas, cinco de ellas puestas en una obra. */
async function obraConCompra() {
  const articuloId = await crearArticulo(h.propietario, h.e.referencias);
  const compra = await comprar(h.e, articuloId, { cantidad: '10', costo: 1000 });
  const activo = await h.propietario.post(ACTIVOS, datosDeActivo(claseId));
  ok(activo);
  const salida = await h.propietario.post('/api/inventarios/salidas', {
    fecha: haceDias(6),
    bodegaId: h.e.bodegaId,
    destino: 'obra_de_activo_fijo',
    conceptoDeGastoId: null,
    localidadId: null,
    departamentoId: null,
    activoFijoId: activo.cuerpo.id,
    usoDeLaObra: 'material_de_obra',
    entregadoA: 'Pedro',
    observaciones: null,
    renglones: [{ articuloId, cantidad: '5', loteId: null, unidadId: null, costoTotal: null }],
  });
  ok(salida);
  return { articuloId, compra, activoId: activo.cuerpo.id as string, salidaId: salida.cuerpo.id as string };
}

const anularSalida = (salidaId: string) =>
  h.propietario.post(`/api/inventarios/salidas/${salidaId}/anular`, { motivo: 'Mal' });

const costosVigentes = async (activoId: string) =>
  ((await h.propietario.get(`${ACTIVOS}/${activoId}/costos`)).cuerpo.costos as Array<Record<string, any>>)
    .filter((costo) => costo.estado !== 'anulado')
    .map((costo) => Number(costo.monto))
    .sort((a, b) => a - b);

describe('un costo adicional sobre lo puesto en una obra', () => {
  it('llega al activo en construcción y se anula con el costo adicional', async () => {
    const { compra, activoId } = await obraConCompra();

    const flete = await costoAdicional(h.e, { entradaIds: [compra.entradaId], monto: '100.00' });
    ok(flete);
    expect(await costosVigentes(activoId)).toEqual([50, 500]);

    const anulado = await h.propietario.post(`/api/inventarios/costos-adicionales/${flete.cuerpo.id}/anular`, {
      motivo: 'Mal',
    });
    ok(anulado, 200);
    expect(await costosVigentes(activoId)).toEqual([500]);
    expect(await h.hechosConError()).toEqual([]);
  });

  it('con el activo ya en uso no se le manda nada y el hecho espera al contador, también al reprocesar', async () => {
    const { compra, activoId } = await obraConCompra();
    ok(await h.propietario.post(`${ACTIVOS}/${activoId}/poner-en-uso`, { fechaDeInicioDeUso: haceDias(4) }), 200);

    const cambios = await h.cambios(['inventario', 'gasto', 'puente', 'construcciones'], async () => {
      const flete = await costoAdicional(h.e, { entradaIds: [compra.entradaId], monto: '100.00' });
      ok(flete);
      expect(flete.cuerpo.avisos).toEqual([AVISOS_DE_OBRA_EN_USO.costo.conContabilidad]);
      ok(await h.propietario.post('/api/contabilidad/hechos/reprocesar', {}), 200);
    });

    expect(cambios).toEqual([0, 0, 0, 0]);
    expect(await costosVigentes(activoId)).toEqual([500]);
    expect(await h.hechosConError()).toContainEqual({
      nombre: 'inventarios.costo_ajustado',
      error_codigo: 'obra_en_uso',
    });
  });
});

describe('anular la salida a obra con una rebaja encima', () => {
  it('no deja el activo en negativo: se le quita todo y quedan las cuentas como antes', async () => {
    const { compra, activoId, salidaId } = await obraConCompra();
    const rebaja = await nota(h.e, compra.documentoId, 100);
    ok(await rebajar(h.e, { lineaId: rebaja.lineaIds[0]!, monto: '100.00', dias: 3 }));
    expect(await costosVigentes(activoId)).toEqual([-50, 500]);

    ok(await anularSalida(salidaId), 200);

    expect((await costosVigentes(activoId)).reduce((total, monto) => total + monto, 0)).toBe(0);
  });
});

describe('un usuario de una sola bodega cuyo registro atrasado cambia salidas de otra', () => {
  let bodeguero: ClienteApi;
  let otraBodegaId: string;

  beforeAll(async () => {
    otraBodegaId = await crearBodega(h.propietario);
    bodeguero = await crearUsuarioConPermisos(entorno, h.e.cuenta, {
      nombres: 'Solo una',
      apellidos: 'Bodega',
      permisos: ['inventarios.entradas.crear', 'inventarios.bodegas.ver'],
    });
    const { id } = (await bodeguero.get('/api/sesion')).cuerpo.usuario;
    ok(await h.propietario.put(`/api/inventarios/bodegas/accesos/${id}`, { bodegaIds: [otraBodegaId] }), 200);
  });

  const entradaAtrasada = (articuloId: string) =>
    entrada(bodeguero, {
      bodegaId: otraBodegaId,
      fecha: haceDias(8),
      causa: 'otra',
      renglones: [{ articuloId, cantidad: '10', costoTotal: '3000.00' }],
    });

  it('se rechaza la de obra sin decirle cuál es el documento de la otra bodega', async () => {
    const { articuloId } = await obraConCompra();

    const respuesta = await entradaAtrasada(articuloId);

    expect(respuesta.cuerpo.error).toMatchObject({
      codigo: 'recalculo_cambia_salida_de_obra',
      detalles: { documentoIds: [] },
    });
    expect(respuesta.cuerpo.error.mensaje).toContain('otra bodega');
  });

  it('corrige la salida que no ve igual que lo haría el contador', async () => {
    const articuloId = await crearArticulo(h.propietario, h.e.referencias);
    await comprar(h.e, articuloId, { cantidad: '10', costo: 1000 });
    const renglones = [{ articuloId, cantidad: '5' }];
    ok(await salida(h.propietario, h.e, { bodegaId: h.e.bodegaId, fecha: haceDias(6), renglones }));

    const cambios = await h.cambios(['inventario', 'gasto'], async () => ok(await entradaAtrasada(articuloId)));

    // El promedio pasa de Q100 a Q200: los 5 que salieron valen Q500 más.
    expect(cambios[1]).toBe(50_000);
    expect(await h.hechosConError()).not.toContainEqual(expect.objectContaining({ error_codigo: 'interno' }));
  });
});

describe('con Activos fijos apagado', () => {
  it('el costo adicional no se le manda, el hecho espera y reprocesar no lo contabiliza', async () => {
    const { compra, activoId } = await obraConCompra();
    const ruta = `/api/plataforma/cuentas/${h.e.cuenta.cuentaId}/modulos/activos-fijos`;
    ok(await entorno.soporte.delete(ruta), 200);

    const cambios = await h.cambios(['inventario', 'gasto', 'puente', 'construcciones'], async () => {
      ok(await costoAdicional(h.e, { entradaIds: [compra.entradaId], monto: '100.00' }));
      ok(await h.propietario.post('/api/contabilidad/hechos/reprocesar', {}), 200);
    });

    expect(cambios).toEqual([0, 0, 0, 0]);
    expect(await h.hechosConError()).toContainEqual({
      nombre: 'inventarios.costo_ajustado',
      error_codigo: 'obra_en_uso',
    });
    ok(await entorno.soporte.put(ruta), 200);
    expect(await costosVigentes(activoId)).toEqual([500]);
  });
});

describe('el aviso según los módulos activos', () => {
  it('sin Contabilidad y con Activos fijos dice que el activo no cambió, en costo y en rebaja', async () => {
    const { compra, activoId } = await obraConCompra();
    ok(await h.propietario.post(`${ACTIVOS}/${activoId}/poner-en-uso`, { fechaDeInicioDeUso: haceDias(4) }), 200);
    const ruta = `/api/plataforma/cuentas/${h.e.cuenta.cuentaId}/modulos/contabilidad`;
    ok(await entorno.soporte.delete(ruta), 200);

    const flete = await costoAdicional(h.e, { entradaIds: [compra.entradaId], monto: '100.00' });
    const credito = await nota(h.e, compra.documentoId, 100);
    const rebaja = await rebajar(h.e, { lineaId: credito.lineaIds[0]!, monto: '100.00', dias: 3 });

    ok(await entorno.soporte.put(ruta), 200);
    ok(flete);
    ok(rebaja);
    expect(flete.cuerpo.avisos).toContain(AVISOS_DE_OBRA_EN_USO.costo.soloActivosFijos);
    expect(rebaja.cuerpo.avisos).toContain(AVISOS_DE_OBRA_EN_USO.rebaja.soloActivosFijos);
  });
});
