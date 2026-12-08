import { fijar } from './soporte/cuentas-por-cobrar-funciones.js';
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const RUTA = '/api/cuentas-por-cobrar/cajas';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let otraCuenta: CuentaDePrueba;
let lector: ClienteApi;
let bodegaId: string;
let directaId: string;

const datos = (nombre: string, cambios: Record<string, unknown> = {}) => ({
  nombre,
  localidadId: null,
  bodegaId: null,
  activa: true,
  ...cambios,
});

const auditoria = (recurso: string, accion: string, registroId: string) =>
  comoPropietario<{ anterior: Record<string, unknown> }>(
    'select anterior from core.auditoria where recurso = $1 and accion = $2 and registro_id = $3',
    [recurso, accion, registroId],
  );

async function crear(nombre: string, cambios: Record<string, unknown> = {}): Promise<string> {
  const respuesta = await cuenta.propietario.post(RUTA, datos(nombre, cambios));
  expect(respuesta.estado).toBe(201);
  return respuesta.cuerpo.id;
}

beforeAll(async () => {
  const modulos = ['terceros', 'libro-de-compras', 'inventarios', 'cuentas-por-cobrar'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Cajas', usuario: 'propietariocajas', modulos });
  await fijar(cuenta.empresaId, 'caja = true'); // encendida «de antes» de que exigiera Bancos
  otraCuenta = await darDeAltaCuenta(entorno, { nombre: 'Cajas ajena', usuario: 'propietariocajasajena', modulos });
  lector = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Lee',
    apellidos: 'Cajas',
    permisos: ['cuentas-por-cobrar.cajas.ver'],
  });
  const bodega = await cuenta.propietario.post('/api/inventarios/bodegas', {
    codigo: 'B-CAJA',
    nombre: 'Bodega de caja',
    localidadId: null,
    responsable: null,
    responsableUsuarioId: null,
    activo: true,
  });
  bodegaId = bodega.cuerpo.id;
  directaId = (
    await comoPropietario<{ id: string }>(
      `select id from cuentas_por_cobrar.cajas where empresa_id = $1 and clase = 'directa'`,
      [cuenta.empresaId],
    )
  )[0]!.id;
});

describe('cajas: permisos', () => {
  it('sin sesión responde 401 y sin el permiso de cada acción, 403', async () => {
    const sinSesion = entorno.nuevoCliente();

    expect((await sinSesion.get(RUTA)).estado).toBe(401);
    const respuestas = await Promise.all([
      lector.post(RUTA, datos('No')),
      lector.put(`${RUTA}/${directaId}`, datos('No')),
      lector.delete(`${RUTA}/${directaId}`),
      lector.get(`${RUTA}/exportar`),
      lector.get(`${RUTA}/accesos/cajas`),
    ]);
    expect(respuestas.map((r) => r.estado)).toEqual([403, 403, 403, 403, 403]);
  });
});

describe('cajas: alta, lectura y edición', () => {
  it('crea una caja con turno ligada a una bodega y la devuelve con su nombre', async () => {
    const id = await crear('Caja del frente', { bodegaId });

    const leida = await cuenta.propietario.get(`${RUTA}/${id}`);

    expect(leida.cuerpo).toMatchObject({
      nombre: 'Caja del frente',
      clase: 'con_turno',
      bodegaId,
      bodegaNombre: 'Bodega de caja',
      activa: true,
    });
  });

  it('el nombre no se repite en la empresa (sin importar mayúsculas) pero sí en otra empresa', async () => {
    await crear('Caja repetida');

    const repetida = await cuenta.propietario.post(RUTA, datos('CAJA REPETIDA'));
    const enOtra = await otraCuenta.propietario.post(RUTA, datos('Caja repetida'));

    expect(repetida.estado).toBe(409);
    expect(enOtra.estado).toBe(201);
  });

  it('rechaza un nombre vacío o muy largo, y una bodega que no existe', async () => {
    const vacio = await cuenta.propietario.post(RUTA, datos(' '));
    const largo = await cuenta.propietario.post(RUTA, datos('x'.repeat(81)));
    const sinBodega = await cuenta.propietario.post(
      RUTA,
      datos('Con bodega falsa', { bodegaId: '00000000-0000-4000-8000-000000000000' }),
    );

    expect([vacio.estado, largo.estado, sinBodega.estado]).toEqual([400, 400, 404]);
  });

  it('no se apunta a una bodega de otra empresa', async () => {
    const ajena = await otraCuenta.propietario.post('/api/inventarios/bodegas', {
      codigo: 'B-AJENA',
      nombre: 'Bodega ajena',
      localidadId: null,
      responsable: null,
      responsableUsuarioId: null,
      activo: true,
    });

    const respuesta = await cuenta.propietario.post(RUTA, datos('Con bodega ajena', { bodegaId: ajena.cuerpo.id }));

    expect(respuesta.estado).toBe(404);
  });

  it('edita el nombre, inactiva y reactiva con su rastro en la auditoría', async () => {
    const id = await crear('Caja a editar');

    const editada = await cuenta.propietario.put(`${RUTA}/${id}`, datos('Caja editada'));
    await cuenta.propietario.put(`${RUTA}/${id}`, datos('Caja editada', { activa: false }));
    await cuenta.propietario.put(`${RUTA}/${id}`, datos('Caja editada', { activa: true }));

    expect(editada.cuerpo.nombre).toBe('Caja editada');
    expect(await auditoria('cuentas-por-cobrar.cajas', 'inactivar', id)).toHaveLength(1);
    expect(await auditoria('cuentas-por-cobrar.cajas', 'reactivar', id)).toHaveLength(1);
  });

  it('elimina una caja sin turnos y deja su rastro con quién tenía acceso', async () => {
    const id = await crear('Caja a eliminar');

    const borrada = await cuenta.propietario.delete(`${RUTA}/${id}`);

    expect(borrada.estado).toBe(204);
    expect((await cuenta.propietario.get(`${RUTA}/${id}`)).estado).toBe(404);
    const rastro = await auditoria('cuentas-por-cobrar.cajas', 'eliminar', id);
    expect(rastro[0]?.anterior).toMatchObject({ nombre: 'Caja a eliminar', usuariosConAcceso: [expect.anything()] });
  });

  it('una caja con turnos no se elimina: queda en uso', async () => {
    const id = await crear('Caja con historia');
    expect(
      (await cuenta.propietario.post('/api/cuentas-por-cobrar/turnos', { cajaId: id, fondoInicial: '0' })).estado,
    ).toBe(201);

    const borrada = await cuenta.propietario.delete(`${RUTA}/${id}`);

    expect(borrada.estado).toBe(409);
    expect((await cuenta.propietario.get(`${RUTA}/${id}`)).estado).toBe(200);
  });

  it('una caja con turno abierto no se inactiva', async () => {
    const id = await crear('Caja ocupada');
    await cuenta.propietario.post('/api/cuentas-por-cobrar/turnos', { cajaId: id, fondoInicial: '10' });

    const respuesta = await cuenta.propietario.put(`${RUTA}/${id}`, datos('Caja ocupada', { activa: false }));

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('caja_con_turno_abierto');
  });
});

describe('cajas: la caja directa', () => {
  it('la ven todos los que pueden ver cajas, aunque no tengan ninguna asignada', async () => {
    const lista = (await lector.get(RUTA)).cuerpo as Array<{ id: string; clase: string }>;

    expect(lista.map((caja) => caja.clase)).toEqual(['directa']);
    expect(lista[0]!.id).toBe(directaId);
  });

  it('no se edita, no se inactiva y no se elimina', async () => {
    const editada = await cuenta.propietario.put(`${RUTA}/${directaId}`, datos('Otro nombre'));
    const inactivada = await cuenta.propietario.put(`${RUTA}/${directaId}`, datos('Venta directa', { activa: false }));
    const borrada = await cuenta.propietario.delete(`${RUTA}/${directaId}`);

    for (const respuesta of [editada, inactivada, borrada]) {
      expect(respuesta.estado).toBe(422);
      expect(respuesta.cuerpo.error.codigo).toBe('caja_directa_intocable');
    }
  });

  it('no abre turnos', async () => {
    const respuesta = await cuenta.propietario.post('/api/cuentas-por-cobrar/turnos', {
      cajaId: directaId,
      fondoInicial: '0',
    });

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('caja_sin_turnos');
  });
});

describe('cajas: Excel', () => {
  it('exporta las cajas de la empresa', async () => {
    const respuesta = await cuenta.propietario.get(`${RUTA}/exportar`);

    expect(respuesta.estado).toBe(200);
    expect(String(respuesta.cabeceras['content-type'])).toContain('spreadsheetml');
  });
});
