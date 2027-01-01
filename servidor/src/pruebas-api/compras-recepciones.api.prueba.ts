import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { enTransaccionQueSeDeshace } from './soporte/como-aplicacion.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { consultar, HOY } from './soporte/escenario-de-documentos.js';
import { cuerpoDeDevolucion, RUTA_POR_FACTURAR } from './soporte/escenario-de-por-facturar.js';
import { prepararRecepciones, type EscenarioDeRecepciones } from './soporte/escenario-de-recepciones.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const RUTA = '/api/compras/ordenes';

const entorno = usarEntornoApi();
let e: EscenarioDeRecepciones;
let bodeguero: ClienteApi;

const propietario = () => e.cuenta.propietario;

const lineaDeBodega = () => ({
  tipo: 'bien',
  destinoDelCosto: 'inventario',
  conceptoId: e.conceptoDeInventarioId,
  articuloId: e.articuloId,
  unidadId: e.referencias.unidadBaseId,
  descripcion: 'Concentrado',
  cantidad: '40',
  precioUnitario: '112',
});

const lineaDeServicio = () => ({
  tipo: 'servicio',
  destinoDelCosto: 'gasto',
  conceptoId: e.conceptoId,
  descripcion: 'Flete',
  cantidad: '1',
  precioUnitario: '500',
});

const cuerpo = (lineas: unknown[] = [lineaDeBodega(), lineaDeServicio()]) => ({
  proveedorId: e.proveedorId,
  fecha: HOY,
  lineas,
});

async function ordenEnviada(lineas?: unknown[]) {
  const creada = await propietario().post(RUTA, cuerpo(lineas));
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  const enviada = await propietario().post(`${RUTA}/${creada.cuerpo.id}/enviar`, { revision: 1 });
  expect(enviada.estado, JSON.stringify(enviada.cuerpo)).toBe(200);
  return enviada.cuerpo as Record<string, any>;
}

const leer = async (id: string) => (await propietario().get(`${RUTA}/${id}`)).cuerpo;

const recibo = (orden: Record<string, any>, lineas: [number, string][], cambios: Record<string, unknown> = {}) => ({
  revision: orden.revision,
  fecha: HOY,
  bodegaId: e.bodegaId,
  claveDeIdempotencia: crypto.randomUUID(),
  lineas: lineas.map(([indice, cantidad]) => ({ lineaDeOrdenId: orden.lineas[indice].id, cantidad })),
  ...cambios,
});

const recibir = (id: string, cuerpoDelRecibo: unknown, quien = propietario()) =>
  quien.post(`${RUTA}/${id}/recepciones`, cuerpoDelRecibo);

async function recibido(orden: Record<string, any>, lineas: [number, string][]) {
  const respuesta = await recibir(orden.id, recibo(orden, lineas));
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.recepcion as Record<string, any>;
}

const anularRecibo = (id: string) => propietario().post(`/api/compras/recepciones/${id}/anular`, { motivo: 'Mal' });

/** Devuelve desde Inventarios, antes de la factura, parte de lo que entró con un recibo. */
async function devolver(documentoId: string, cantidad: string) {
  const ruta = `${RUTA_POR_FACTURAR}/${documentoId}`;
  const [entrada] = (await propietario().get(ruta)).cuerpo.porFacturar;
  const respuesta = await propietario().post(
    `${ruta}/devoluciones`,
    cuerpoDeDevolucion(entrada.movimientoId, cantidad),
  );
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
}

beforeAll(async () => {
  e = await prepararRecepciones(entorno, 'ordenesrecibo', ['compras']);
  bodeguero = await crearUsuarioConPermisos(entorno, e.cuenta, {
    nombres: 'Bodeguero',
    apellidos: 'Sinprecios',
    permisos: [
      'compras.ordenes.ver',
      'compras.recepciones.ver',
      'compras.recepciones.crear',
      'inventarios.bodegas.ver',
    ],
  });
  const { id } = (await bodeguero.get('/api/sesion')).cuerpo.usuario;
  await propietario().put(`/api/inventarios/bodegas/accesos/${id}`, { bodegaIds: [e.bodegaId] });
});

describe('recibir en partes contra la orden', () => {
  it('entra a bodega al precio de la orden, dice «25 de 40» y un recibo anulado lo deshace', async () => {
    const orden = await ordenEnviada([lineaDeBodega()]);

    const primera = await recibido(orden, [[0, '25']]);
    const conParte = await leer(orden.id);
    const movimientos = await consultar<{ cantidad: string; costo: string }>(
      'select cantidad, costo_total as costo from inventarios.movimientos where documento_id = $1',
      [primera.documentoDeInventarioId],
    );
    const lista = (await propietario().get(RUTA)).cuerpo.find((o: { id: string }) => o.id === orden.id);

    expect(movimientos).toHaveLength(1);
    expect(Number(movimientos[0]!.cantidad)).toBe(25);
    expect(conParte.lineas[0]).toMatchObject({ recibida: '25.0000', pendiente: '15.0000' });
    expect(lista.avance).toMatchObject({ recibida: '25.0000', pedida: '40.0000' });
    expect(conParte.acciones).toMatchObject({ anular: false, recibir: true });

    expect((await anularRecibo(primera.id)).estado).toBe(200);
    expect((await leer(orden.id)).lineas[0]).toMatchObject({ recibida: '0.0000', pendiente: '40.0000' });
  });

  it('lo devuelto antes de la factura vuelve a quedar pendiente, del recibo que sea', async () => {
    const orden = await ordenEnviada([lineaDeBodega()]);
    const primera = await recibido(orden, [[0, '25']]);
    const segunda = await recibido(await leer(orden.id), [[0, '15']]);

    await devolver(primera.documentoDeInventarioId, '5');
    const conUna = await leer(orden.id);
    await devolver(segunda.documentoDeInventarioId, '2');
    const conDos = await leer(orden.id);
    const repuesto = await recibir(orden.id, recibo(conDos, [[0, '7']]));

    expect(conUna.lineas[0]).toMatchObject({ recibida: '35.0000', pendiente: '5.0000' });
    expect(conDos.lineas[0]).toMatchObject({ recibida: '33.0000', pendiente: '7.0000' });
    expect(repuesto.estado, JSON.stringify(repuesto.cuerpo)).toBe(201);
    expect((await leer(orden.id)).lineas[0]).toMatchObject({ recibida: '40.0000', pendiente: '0.0000' });
  });

  it('lo que no es de bodega queda como conformidad, sin movimiento', async () => {
    const orden = await ordenEnviada();

    const conformidad = await recibido(orden, [[1, '1']]);

    expect(conformidad.documentoDeInventarioId).toBeNull();
    expect((await leer(orden.id)).avance).toMatchObject({ lineas: 2, completas: 1 });
  });

  it('el reintento no duplica y la revisión vieja se rechaza', async () => {
    const orden = await ordenEnviada([lineaDeBodega()]);
    const pedido = recibo(orden, [[0, '5']]);

    const primera = await recibir(orden.id, pedido);
    const repetida = await recibir(orden.id, pedido);
    const vieja = await recibir(orden.id, recibo(orden, [[0, '5']]));

    expect([primera.estado, repetida.estado, vieja.estado]).toEqual([201, 201, 409]);
    expect(repetida.cuerpo.recepcion.id).toBe(primera.cuerpo.recepcion.id);
    expect((await leer(orden.id)).lineas[0].recibida).toBe('5.0000');
  });

  it('con algo recibido no se anula, no se baja ni se quita; se cierra lo pendiente por línea', async () => {
    const orden = await ordenEnviada();
    await recibido(orden, [[0, '25']]);
    const actual = await leer(orden.id);
    const conId = (indice: number, linea: Record<string, unknown>) => ({ id: actual.lineas[indice].id, ...linea });
    const corregir = (lineas: unknown[]) =>
      propietario().put(`${RUTA}/${orden.id}`, { ...cuerpo(lineas), revision: actual.revision });

    const anulada = await propietario().post(`${RUTA}/${orden.id}/anular`, {
      motivo: 'x',
      revision: actual.revision,
    });
    const bajada = await corregir([conId(0, { ...lineaDeBodega(), cantidad: '24' }), conId(1, lineaDeServicio())]);
    const quitada = await corregir([conId(1, lineaDeServicio())]);
    const linea = `${RUTA}/${orden.id}/lineas/${actual.lineas[0].id}/cerrar`;
    const cerrada = await propietario().post(linea, { motivo: 'No hay más', revision: actual.revision });

    expect([anulada.estado, bajada.estado, quitada.estado]).toEqual([422, 422, 422]);
    expect(cerrada.cuerpo).toMatchObject({ estado: 'vigente' });
    expect(cerrada.cuerpo.lineas[0]).toMatchObject({ cantidadCerrada: '15.0000', pendiente: '0.0000' });
  });

  it('corregir conservando lo recibido mantiene la línea y su avance', async () => {
    const orden = await ordenEnviada([lineaDeBodega()]);
    await recibido(orden, [[0, '25']]);
    const actual = await leer(orden.id);
    const linea = { id: actual.lineas[0].id, ...lineaDeBodega(), cantidad: '30' };

    const corregida = await propietario().put(`${RUTA}/${orden.id}`, {
      ...cuerpo([linea]),
      revision: actual.revision,
    });

    expect(corregida.estado, JSON.stringify(corregida.cuerpo)).toBe(200);
    expect(corregida.cuerpo.lineas[0]).toMatchObject({ id: linea.id, recibida: '25.0000', pendiente: '5.0000' });
  });

  it('quien no ve precios recibe sin que ninguna respuesta los lleve', async () => {
    const orden = await ordenEnviada([lineaDeBodega()]);

    const porRecibir = await bodeguero.get(`${RUTA}/${orden.id}/por-recibir`);
    const anotada = await recibir(orden.id, recibo(orden, [[0, '10']]), bodeguero);
    const lista = await bodeguero.get(`${RUTA}/${orden.id}/recepciones`);
    const anular = await bodeguero.post(`/api/compras/recepciones/${lista.cuerpo[0].id}/anular`, { motivo: 'x' });

    expect(porRecibir.cuerpo.bodegas).toHaveLength(1);
    expect(anotada.estado, JSON.stringify(anotada.cuerpo)).toBe(201);
    expect(anular.estado).toBe(403);
    for (const respuesta of [porRecibir, anotada, lista])
      expect(JSON.stringify(respuesta.cuerpo)).not.toMatch(/"(112\.000000|1120\.00|1000\.00|4480\.00)"/);
  });

  it('el «Me llegó» nacido de la orden no se anula desde Inventarios', async () => {
    const orden = await ordenEnviada([lineaDeBodega()]);
    const anotada = await recibido(orden, [[0, '5']]);

    const directa = await propietario().post(
      `/api/inventarios/entradas-por-facturar/${anotada.documentoDeInventarioId}/anular`,
      { motivo: 'x' },
    );

    expect(directa.estado, JSON.stringify(directa.cuerpo)).toBeGreaterThanOrEqual(400);
  });

  it('con órdenes para bodega sin terminar no se apaga Inventarios', async () => {
    await ordenEnviada([lineaDeBodega()]);
    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.cuenta.empresaId });

    const respuesta = await entorno.soporte.delete(`/api/plataforma/cuentas/${e.cuenta.cuentaId}/modulos/inventarios`);

    expect(respuesta.cuerpo.error.mensaje).toContain('para bodega');
  });
});

describe('lo que la base no deja de lo recibido', () => {
  const enLaEmpresa = (sentencia: string, id: string) =>
    enTransaccionQueSeDeshace({ cuentaId: e.cuenta.cuentaId }, async (conexion) => {
      await conexion.query(`select set_config('app.empresa_id', $1, true)`, [e.cuenta.empresaId]);
      return conexion.query(sentencia, [id]).then(
        () => 'pasó',
        (error: { message: string }) => error.message,
      );
    });

  it('un recibo no se borra ni se cambia, y la orden con recibos no se anula a mano', async () => {
    const orden = await ordenEnviada([lineaDeBodega()]);
    const anotada = await recibido(orden, [[0, '5']]);

    const borrar = await enLaEmpresa('delete from compras.recepciones where id = $1', anotada.id);
    const cambiar = await enLaEmpresa(
      'update compras.lineas_de_recepciones set cantidad = 1 where recepcion_id = $1',
      anotada.id,
    );
    const anular = await enLaEmpresa(
      `update compras.ordenes set estado = 'anulada', anulada_por = gen_random_uuid(), anulada_en = now(),
         motivo_de_anulacion = 'x' where id = $1`,
      orden.id,
    );

    expect([borrar, cambiar]).toEqual([expect.stringContaining('permission'), expect.stringContaining('permission')]);
    expect(anular).toBe('orden_no_editable');
  });
});
