import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { enTransaccionQueSeDeshace } from './soporte/como-aplicacion.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  prepararEscenario,
  registrarProveedor,
  type EscenarioDeDocumentos,
} from './soporte/escenario-de-documentos.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const RUTA = '/api/compras/ordenes';
const MODULOS = ['terceros', 'libro-de-compras', 'compras'];
const TODOS = ['ver', 'crear', 'editar', 'eliminar', 'enviar', 'cerrar', 'anular', 'ver-precios'];

const entorno = usarEntornoApi();
let e: EscenarioDeDocumentos;
let otra: EscenarioDeDocumentos;
let sinModulo: CuentaDePrueba;
let ofrecidos: string;
let sinPrecios: ClienteApi;

const propietario = () => e.cuenta.propietario;

const cuerpo = (cambios: Record<string, unknown> = {}, linea: Record<string, unknown> = {}) => ({
  proveedorId: e.proveedorId,
  fecha: '2027-03-10',
  lineas: [
    {
      tipo: 'bien',
      destinoDelCosto: 'gasto',
      conceptoId: e.conceptoId,
      descripcion: 'Abono 15-15-15',
      cantidad: '40',
      precioUnitario: '280',
      ...linea,
    },
  ],
  ...cambios,
});

const enviar = (id: string, revision = 1) => propietario().post(`${RUTA}/${id}/enviar`, { revision });

async function crear(cambios: Record<string, unknown> = {}) {
  const respuesta = await propietario().post(RUTA, cuerpo(cambios));
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo as { id: string };
}

async function crearVigente() {
  const { id } = await crear();
  const enviada = await enviar(id);
  expect(enviada.estado, JSON.stringify(enviada.cuerpo)).toBe(200);
  return enviada.cuerpo;
}

beforeAll(async () => {
  e = await prepararEscenario(entorno, 'comprador', MODULOS);
  otra = await prepararEscenario(entorno, 'compradorajeno', MODULOS);
  sinModulo = await darDeAltaCuenta(entorno, {
    nombre: 'Sin ordenes',
    usuario: 'sinordenes',
    modulos: ['terceros', 'libro-de-compras'],
  });
  ofrecidos = JSON.stringify((await propietario().get('/api/permisos')).cuerpo);
  sinPrecios = await crearUsuarioConPermisos(entorno, e.cuenta, {
    nombres: 'Bodega',
    apellidos: 'Sinprecios',
    permisos: ['ver', 'crear', 'editar', 'enviar', 'anular'].map((accion) => `compras.ordenes.${accion}`),
  });
});

describe('a quien no lo usa no le cambia nada', () => {
  it('sin el módulo no hay rutas ni permisos', async () => {
    const respuesta = await sinModulo.propietario.get(RUTA);
    const { permisos } = (await sinModulo.propietario.get('/api/sesion')).cuerpo;

    const recibos = await sinModulo.propietario.get(`${RUTA}/${crypto.randomUUID()}/recepciones`);

    expect([respuesta.estado, recibos.estado]).toEqual([403, 403]);
    expect(permisos.filter((p: string) => p.startsWith('compras.'))).toEqual([]);
  });

  it('sus permisos solo se ofrecen para un rol a quien tiene el módulo encendido', async () => {
    const ajenos = JSON.stringify((await sinModulo.propietario.get('/api/permisos')).cuerpo);

    expect(ofrecidos).toContain('compras.ordenes');
    expect(ajenos).toContain('terceros.');
    expect(ajenos).not.toContain('compras.ordenes');
  });
});

describe('órdenes de compra por API', () => {
  it('se crea en borrador, se envía con número y copia, y cada corrección guarda otra versión', async () => {
    const borrador = await crear({ observaciones: '  Entregar temprano  ' });
    const enviada = (await enviar(borrador.id)).cuerpo;
    const corregida = await propietario().put(`${RUTA}/${borrador.id}`, {
      ...cuerpo({}, { cantidad: '30' }),
      revision: enviada.revision,
    });
    const vieja = await propietario().put(`${RUTA}/${borrador.id}`, { ...cuerpo(), revision: enviada.revision });
    const versiones = (await propietario().get(`${RUTA}/${borrador.id}/versiones`)).cuerpo;

    expect(borrador).toMatchObject({ estado: 'borrador', numero: null, totalConIva: '11200.00' });
    expect(enviada).toMatchObject({ estado: 'vigente', version: 1, totalEnQuetzales: '11200.00' });
    expect(enviada.numero).toBeGreaterThan(0);
    expect(corregida.cuerpo).toMatchObject({ version: 2, totalConIva: '8400.00', numero: enviada.numero });
    expect([vieja.estado, vieja.cuerpo.error.codigo]).toEqual([409, 'orden_cambiada']);
    expect(versiones.map((v: { contenido: { totalConIva: string } }) => v.contenido.totalConIva)).toEqual([
      '11200.00',
      '8400.00',
    ]);
  });

  it('lo que se vio de un borrador ya no vale si otro lo guardó o lo envió', async () => {
    const { id } = await crear();
    const guardar = (revision: number) => propietario().put(`${RUTA}/${id}`, { ...cuerpo(), revision });

    const primera = await guardar(1);
    const pisada = await guardar(1);
    const enviadaSinVer = await enviar(id, 1);
    const enviada = await enviar(id, primera.cuerpo.revision);
    const tarde = await guardar(primera.cuerpo.revision);

    expect([primera.estado, enviada.estado]).toEqual([200, 200]);
    for (const respuesta of [pisada, enviadaSinVer, tarde])
      expect([respuesta.estado, respuesta.cuerpo.error.codigo]).toEqual([409, 'orden_cambiada']);
    expect(enviada.cuerpo).toMatchObject({ estado: 'vigente', version: 1 });
  });

  it('cerrar marca lo pendiente y anular exige motivo; lo numerado no se elimina', async () => {
    const orden = await crearVigente();
    const eliminada = await propietario().delete(`${RUTA}/${orden.id}`, { revision: orden.revision });
    const cerrada = await propietario().post(`${RUTA}/${orden.id}/cerrar`, {
      motivo: 'Ya no se espera',
      revision: orden.revision,
    });
    const anulada = await propietario().post(`${RUTA}/${orden.id}/anular`, {
      motivo: 'Tarde',
      revision: cerrada.cuerpo.revision,
    });
    const otraOrden = await crearVigente();
    const sinMotivo = await propietario().post(`${RUTA}/${otraOrden.id}/anular`, { motivo: ' ', revision: 2 });
    const conMotivo = await propietario().post(`${RUTA}/${otraOrden.id}/anular`, {
      motivo: 'Se duplicó',
      revision: otraOrden.revision,
    });

    expect(eliminada.estado).toBe(422);
    expect(cerrada.cuerpo.lineas[0]).toMatchObject({ cantidadCerrada: '40.0000', motivoDeCierre: 'Ya no se espera' });
    expect([anulada.estado, sinMotivo.estado, conMotivo.cuerpo.estado]).toEqual([422, 400, 'anulada']);
  });

  it('un borrador se elimina', async () => {
    const { id } = await crear();

    expect((await propietario().delete(`${RUTA}/${id}`, { revision: 1 })).estado).toBe(204);
    expect((await propietario().get(`${RUTA}/${id}`)).estado).toBe(404);
  });

  it('la otra cuenta no la ve, ni sirven sus proveedores ni conceptos', async () => {
    const { id } = await crear();
    const { proveedorId } = await registrarProveedor(otra.cuenta, 'Proveedor ajeno');
    const ajena = await otra.cuenta.propietario.get(`${RUTA}/${id}`);
    const anularAjena = await otra.cuenta.propietario.post(`${RUTA}/${id}/anular`, { motivo: 'x', revision: 1 });
    const conProveedorAjeno = await propietario().post(RUTA, cuerpo({ proveedorId }));
    const conConceptoAjeno = await propietario().post(RUTA, cuerpo({}, { conceptoId: otra.conceptoId }));

    expect([ajena.estado, anularAjena.estado, conProveedorAjeno.estado, conConceptoAjeno.estado]).toEqual([
      404, 404, 404, 404,
    ]);
    expect((await otra.cuenta.propietario.get(RUTA)).cuerpo).toEqual([]);
  });

  it('sin bodega ni otras monedas, la orden es de gasto y en quetzales', async () => {
    const aBodega = await propietario().post(RUTA, cuerpo({}, { destinoDelCosto: 'inventario' }));
    const enDolares = await propietario().post(RUTA, cuerpo({ moneda: 'USD' }));

    expect([aBodega.estado, enDolares.estado]).toEqual([400, 400]);
  });

  it('sin ver precios no los escribe ni recibe ninguno', async () => {
    const orden = await crearVigente();
    const lista = await sinPrecios.get(RUTA);
    const una = await sinPrecios.get(`${RUTA}/${orden.id}`);
    const versiones = await sinPrecios.get(`${RUTA}/${orden.id}/versiones`);
    const escribir = await sinPrecios.post(RUTA, cuerpo());
    const anulada = await sinPrecios.post(`${RUTA}/${orden.id}/anular`, { motivo: 'x', revision: orden.revision });

    expect(escribir.estado).toBe(403);
    for (const respuesta of [lista, una, versiones, anulada]) {
      expect(respuesta.estado).toBe(200);
      expect(JSON.stringify(respuesta.cuerpo)).not.toMatch(/"(11200\.00|10000\.00|280\.000000)"/);
    }
    expect(una.cuerpo.lineas[0]).toMatchObject({ precioUnitario: null, total: null, costo: null, cantidad: '40.0000' });
  });

  it('soporte no pide ni anula', async () => {
    const orden = await crearVigente();
    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.cuenta.empresaId });

    const anular = await entorno.soporte.post(`${RUTA}/${orden.id}/anular`, { motivo: 'x', revision: orden.revision });

    expect((await entorno.soporte.post(RUTA, cuerpo())).estado).toBe(403);
    expect(anular.estado).toBe(403);
  });

  it('con órdenes vigentes no se apaga el módulo', async () => {
    await crearVigente();
    const respuesta = await entorno.soporte.delete(`/api/plataforma/cuentas/${e.cuenta.cuentaId}/modulos/compras`);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeGreaterThanOrEqual(400);
    expect(respuesta.cuerpo.error.mensaje).toContain('sin terminar');
  });
});

describe('lo que la base no deja, aunque el código se equivoque', () => {
  /** Como la aplicación, en una transacción que siempre se deshace: el mensaje con que la base la rechaza. */
  const enLaEmpresa = (sentencia: string, id: string) =>
    enTransaccionQueSeDeshace({ cuentaId: e.cuenta.cuentaId }, async (conexion) => {
      await conexion.query(`select set_config('app.empresa_id', $1, true)`, [e.cuenta.empresaId]);
      return conexion.query(sentencia, [id]).then(
        () => 'pasó',
        (error: { message: string }) => error.message,
      );
    });

  it('las líneas de una orden vigente no se cambian sin versión nueva ni las copias se tocan', async () => {
    const { id } = await crearVigente();

    const lineas = await enLaEmpresa('delete from compras.lineas_de_ordenes where orden_id = $1', id);
    const total = await enLaEmpresa('update compras.ordenes set total_con_iva = 1 where id = $1', id);
    const borrar = await enLaEmpresa('delete from compras.ordenes where id = $1', id);
    const copias = await enLaEmpresa('delete from compras.versiones_de_ordenes where orden_id = $1', id);

    expect([lineas, total, borrar]).toEqual(['orden_no_editable', 'orden_no_editable', 'orden_no_editable']);
    expect(copias).toContain('permission denied');
  });
});

describe('localidades', () => {
  it('quien no las alcanza todas debe decir cuál, y no ve las ajenas', async () => {
    const suya = await crearLocalidadDePrueba(propietario(), 'OC-A');
    const ajena = await crearLocalidadDePrueba(propietario(), 'OC-B');
    const comprador = await crearUsuarioConPermisos(entorno, e.cuenta, {
      nombres: 'Comprador',
      apellidos: 'Campo',
      permisos: TODOS.map((accion) => `compras.ordenes.${accion}`),
    });
    const { id: usuarioId } = (await comprador.get('/api/sesion')).cuerpo.usuario;
    await propietario().put(`/api/empresas/localidades/accesos/${usuarioId}`, { localidadIds: [suya] });
    const { id } = await crear({ localidadId: ajena });

    const sinLocalidad = await comprador.post(RUTA, cuerpo());
    const enLaSuya = await comprador.post(RUTA, cuerpo({ localidadId: suya }));
    const enLaAjena = await comprador.post(RUTA, cuerpo({ localidadId: ajena }));

    expect([sinLocalidad.estado, enLaSuya.estado, enLaAjena.estado]).toEqual([400, 201, 404]);
    expect((await comprador.get(`${RUTA}/${id}`)).estado).toBe(404);
  });
});
