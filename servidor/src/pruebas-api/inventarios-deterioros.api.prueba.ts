/**
 * El deterioro a valor neto realizable (INV-12): la estimación se propone y se registra al último día del mes, no toca el
 * kardex, su reversión y su anulación dejan rastro, el mes cerrado no admite cambios y cada acción tiene su permiso.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { cerrarMes, reabrirMes } from './soporte/escenario-de-cierres.js';
import { crearBodega, entrada, prepararKardex, salida, type EscenarioDeKardex } from './soporte/escenario-de-kardex.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const DETERIOROS = '/api/inventarios/deterioros';

const entorno = usarEntornoApi();
let e: EscenarioDeKardex;
let soloVer: ClienteApi;
let sinPermisos: ClienteApi;
let sinCostos: ClienteApi;
let bodeguero: ClienteApi;
let ajeno: EscenarioDeKardex;

const propietario = () => e.cuenta.propietario;
const codigo = (respuesta: { cuerpo: any }) => respuesta.cuerpo.error?.codigo;

const registrar = (cambios: Record<string, unknown> = {}, cliente = propietario()) =>
  cliente.post(DETERIOROS, {
    articuloId: e.articuloId,
    fecha: '2026-07-31',
    cantidadEvaluada: '150',
    valorNetoRealizableUnitario: '1.500000',
    monto: null,
    clase: null,
    motivo: 'Producto con baja rotación',
    ...cambios,
  });

const movimientosDelKardex = async () =>
  (
    await comoPropietario<{ filas: string }>(
      'select count(*)::text as filas from inventarios.movimientos where empresa_id = $1',
      [e.cuenta.empresaId],
    )
  )[0]!.filas;

beforeAll(async () => {
  e = await prepararKardex(entorno, 'deterioros');
  ajeno = await prepararKardex(entorno, 'deteriorosajeno');
  const compra = await entrada(propietario(), {
    bodegaId: e.bodegaId,
    fecha: '2026-07-01',
    renglones: [{ articuloId: e.articuloId, cantidad: '150', costoTotal: '300.00' }],
  });
  expect(compra.estado, JSON.stringify(compra.cuerpo)).toBe(201);
  const crear = (nombres: string, permisos: string[]) =>
    crearUsuarioConPermisos(entorno, e.cuenta, { nombres: `${nombres} deterioros`, apellidos: 'Pruebas', permisos });
  soloVer = await crear('Solo ve', ['inventarios.deterioros.ver']);
  sinCostos = await crear('Sin costos', [
    'inventarios.deterioros.ver',
    'inventarios.deterioros.crear',
    'inventarios.deterioros.anular',
  ]);
  sinPermisos = await crear('Sin permisos', ['inventarios.existencias.ver']);
  bodeguero = await crear('Bodeguero', ['inventarios.deterioros.ver', 'inventarios.costos.ver']);
  const idBodeguero = (await bodeguero.get('/api/sesion')).cuerpo.usuario.id as string;
  const asignada = await propietario().put(`/api/inventarios/bodegas/accesos/${idBodeguero}`, {
    bodegaIds: [await crearBodega(propietario())],
  });
  expect(asignada.estado).toBe(200);
});

afterAll(async () => {
  expect(await cuadreDelKardex(e.cuenta.empresaId)).toEqual([]);
});

describe('registrar y revertir', () => {
  let deterioroId: string;
  let reversionId: string;

  it('propone el monto con el valor del kardex y no mueve el kardex', async () => {
    const antes = await movimientosDelKardex();

    const respuesta = await registrar();

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(respuesta.cuerpo).toMatchObject({
      numero: 1,
      clase: 'deterioro',
      monto: '75.00',
      estado: 'vigente',
      estimacionVigente: '75.00',
      cantidadEvaluada: '150.0000',
      valorNetoRealizableUnitario: '1.500000',
    });
    deterioroId = respuesta.cuerpo.id;
    expect(await movimientosDelKardex()).toBe(antes);
  });

  it('una segunda evaluación registra la diferencia y una reversión devuelve lo que sobra', async () => {
    const mas = await registrar({ valorNetoRealizableUnitario: '1.000000' });
    const menos = await registrar({ valorNetoRealizableUnitario: '2.000000' });

    expect(mas.cuerpo).toMatchObject({ numero: 2, clase: 'deterioro', monto: '75.00', estimacionVigente: '150.00' });
    expect(menos.cuerpo).toMatchObject({ numero: 3, clase: 'reversion', monto: '150.00', estimacionVigente: '0.00' });
    reversionId = menos.cuerpo.id;
  });

  it('con monto escrito respeta el valor del kardex y la estimación vigente', async () => {
    const pasa = await registrar({ monto: '300.01', clase: 'deterioro' });
    const sobra = await registrar({ monto: '0.01', clase: 'reversion' });

    expect([pasa.estado, codigo(pasa)]).toEqual([422, 'deterioro_mayor_que_el_valor']);
    expect([sobra.estado, codigo(sobra)]).toEqual([422, 'reversion_mayor_que_la_estimacion']);
  });

  it('la cantidad evaluada debe ser toda la existencia de la empresa', async () => {
    const parcial = await registrar({ cantidadEvaluada: '10', valorNetoRealizableUnitario: '0.500000' });
    const demas = await registrar({ cantidadEvaluada: '1000', valorNetoRealizableUnitario: '0.100000' });

    expect([parcial.estado, codigo(parcial)]).toEqual([422, 'cantidad_evaluada_distinta_de_la_existencia']);
    expect([demas.estado, codigo(demas)]).toEqual([422, 'cantidad_evaluada_distinta_de_la_existencia']);
  });

  it('exige el último día del mes y rechaza lo que no tiene diferencia', async () => {
    const fecha = await registrar({ fecha: '2026-07-15' });
    const sinDiferencia = await registrar({ valorNetoRealizableUnitario: '2.000000' });

    expect([fecha.estado, codigo(fecha)]).toEqual([400, 'documento_invalido']);
    expect([sinDiferencia.estado, codigo(sinDiferencia)]).toEqual([400, 'documento_invalido']);
  });

  it('lista y consulta, con filtros', async () => {
    const todos = (await propietario().get(DETERIOROS)).cuerpo as Array<{ id: string }>;
    const vigentes = (await propietario().get(`${DETERIOROS}?articuloId=${e.articuloId}&estado=vigente`)).cuerpo;
    const uno = await propietario().get(`${DETERIOROS}/${reversionId}`);

    expect(todos.map((d) => d.id)).toContain(deterioroId);
    expect(vigentes).toHaveLength(3);
    expect(uno.cuerpo).toMatchObject({ clase: 'reversion', articuloId: e.articuloId });
  });

  it('anular deja rastro, y no se anula lo que dejaría la estimación negativa', async () => {
    const negativa = await propietario().post(`${DETERIOROS}/${deterioroId}/anular`, { motivo: 'Error' });
    const anulada = await propietario().post(`${DETERIOROS}/${reversionId}/anular`, {
      motivo: 'Se revirtió por error',
    });

    expect([negativa.estado, codigo(negativa)]).toEqual([422, 'reversion_mayor_que_la_estimacion']);
    expect(anulada.cuerpo).toMatchObject({ estado: 'anulado', estimacionVigente: '150.00' });
    const [auditado] = await comoPropietario<{ anterior: { estado: string; monto: string }; motivo: string }>(
      "select anterior, motivo from core.auditoria where recurso = 'inventarios.deterioros' and accion = 'anular' and registro_id = $1",
      [reversionId],
    );
    expect(auditado).toMatchObject({
      motivo: 'Se revirtió por error',
      anterior: { estado: 'vigente', monto: '150.00' },
    });
    const otra = await propietario().post(`${DETERIOROS}/${reversionId}/anular`, { motivo: 'Otra vez' });
    expect(codigo(otra)).toBe('documento_ya_anulado');
  });
});

describe('mes cerrado', () => {
  it('con el mes cerrado no se registra ni se anula, y al reabrirlo vuelve a admitirse', async () => {
    const cerrado = await cerrarMes(propietario(), '2026-07-01');
    expect(cerrado.estado, JSON.stringify(cerrado.cuerpo)).toBe(200);
    const { id } = ((await propietario().get(`${DETERIOROS}?estado=vigente`)).cuerpo as Array<{ id: string }>)[0]!;

    const nuevo = await registrar({ monto: '1.00', clase: 'deterioro' });
    const anular = await propietario().post(`${DETERIOROS}/${id}/anular`, { motivo: 'No procede' });

    expect([nuevo.estado, codigo(nuevo)]).toEqual([422, 'mes_cerrado']);
    expect([anular.estado, codigo(anular)]).toEqual([422, 'mes_cerrado']);
    await reabrirMes(propietario(), '2026-07-01');
    expect((await registrar({ monto: '1.00', clase: 'deterioro' })).estado).toBe(201);
  });
});

describe('permisos y aislamiento', () => {
  it('cada acción exige su permiso', async () => {
    const lista = await soloVer.get(DETERIOROS);

    expect(lista.estado).toBe(200);
    expect((await registrar({}, soloVer)).estado).toBe(403);
    expect((await sinPermisos.get(DETERIOROS)).estado).toBe(403);
    const { id } = (lista.cuerpo as Array<{ id: string }>)[0]!;
    expect((await soloVer.post(`${DETERIOROS}/${id}/anular`, { motivo: 'x' })).estado).toBe(403);
  });

  it('sin costos.ver no registra ni anula, y lo que lee va sin dinero', async () => {
    const registro = await registrar({}, sinCostos);
    const { id } = ((await propietario().get(DETERIOROS)).cuerpo as Array<{ id: string }>)[0]!;
    const anular = await sinCostos.post(`${DETERIOROS}/${id}/anular`, { motivo: 'x' });
    const lista = (await sinCostos.get(DETERIOROS)).cuerpo as Array<Record<string, unknown>>;
    const uno = await sinCostos.get(`${DETERIOROS}/${id}`);

    expect([registro.estado, codigo(registro)]).toEqual([422, 'deterioro_sin_vision_completa']);
    expect([anular.estado, codigo(anular)]).toEqual([422, 'deterioro_sin_vision_completa']);
    expect(lista[0]).toMatchObject({ monto: null, valorNetoRealizableUnitario: null });
    expect(uno.cuerpo).toMatchObject({ monto: null, valorNetoRealizableUnitario: null });
  });

  it('sin alcance a todas las bodegas no ve la existencia ni el dinero de la empresa', async () => {
    const lista = (await bodeguero.get(DETERIOROS)).cuerpo as Array<Record<string, unknown>>;
    const { id } = lista[0] as { id: string };
    const uno = await bodeguero.get(`${DETERIOROS}/${id}`);

    expect(lista.length).toBeGreaterThan(0);
    for (const dto of [...lista, uno.cuerpo]) {
      expect(dto).toMatchObject({ cantidadEvaluada: null, monto: null, valorNetoRealizableUnitario: null });
      expect(dto).not.toHaveProperty('estimacionVigente');
    }
  });

  it('otra empresa no ve ni anula los deterioros', async () => {
    const { id } = ((await propietario().get(DETERIOROS)).cuerpo as Array<{ id: string }>)[0]!;
    const otro = ajeno.cuenta.propietario;

    expect((await otro.get(DETERIOROS)).cuerpo).toEqual([]);
    expect((await otro.get(`${DETERIOROS}/${id}`)).estado).toBe(404);
    expect((await otro.post(`${DETERIOROS}/${id}/anular`, { motivo: 'x' })).estado).toBe(404);
    expect((await registrar({ articuloId: ajeno.articuloId })).estado).toBe(404);
  });

  it('la base rechaza lo que las reglas no admiten', async () => {
    await expect(
      comoPropietario(
        `insert into inventarios.deterioros (empresa_id, numero, fecha, articulo_id, clase, monto, cantidad_evaluada, valor_neto_realizable_unitario, motivo)
         values ($1, 99, '2026-07-31', $2, 'deterioro', 0, 1, 1, 'x')`,
        [e.cuenta.empresaId, e.articuloId],
      ),
    ).rejects.toThrow(/deterioros_monto_positivo/);
  });
});

describe('artículo sin existencia', () => {
  it('se revierte lo estimado con cantidad cero, aunque el artículo ya esté sin existencia', async () => {
    const cliente = ajeno.cuenta.propietario;
    const compra = await entrada(cliente, {
      bodegaId: ajeno.bodegaId,
      fecha: '2026-07-01',
      renglones: [{ articuloId: ajeno.articuloId, cantidad: '10', costoTotal: '100.00' }],
    });
    expect(compra.estado, JSON.stringify(compra.cuerpo)).toBe(201);
    const estimado = await registrar(
      { articuloId: ajeno.articuloId, cantidadEvaluada: '10', valorNetoRealizableUnitario: '1.000000' },
      cliente,
    );
    expect(estimado.cuerpo).toMatchObject({ clase: 'deterioro', monto: '90.00' });
    const baja = await salida(cliente, ajeno, {
      bodegaId: ajeno.bodegaId,
      fecha: '2026-08-05',
      renglones: [{ articuloId: ajeno.articuloId, cantidad: '10' }],
    });
    expect(baja.estado, JSON.stringify(baja.cuerpo)).toBe(201);

    const reversion = await registrar(
      { articuloId: ajeno.articuloId, fecha: '2026-08-31', cantidadEvaluada: '0', valorNetoRealizableUnitario: '0' },
      cliente,
    );

    expect(reversion.estado, JSON.stringify(reversion.cuerpo)).toBe(201);
    expect(reversion.cuerpo).toMatchObject({ clase: 'reversion', monto: '90.00', estimacionVigente: '0.00' });
  });
});
