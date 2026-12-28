import { readFile } from 'node:fs/promises';
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const RUTA = '/api/planilla/grupos-de-pago';
const ACCESOS = `${RUTA}/accesos`;
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let otraCuenta: CuentaDePrueba;
let contador = 0;

/** Un grupo semanal con código y nombre propios (son únicos por empresa). */
const datos = (cambios: Record<string, unknown> = {}) => {
  contador += 1;
  return {
    codigo: `GRUPO-${contador}`,
    nombre: `Grupo ${contador}`,
    periodicidad: 'semanal',
    fechaAncla: '2026-01-05',
    localidadId: null,
    activo: true,
    ...cambios,
  };
};

const idDe = async (cliente: ClienteApi) => (await cliente.get('/api/sesion')).cuerpo.usuario.id as string;

const rastro = (accion: string, id: string) =>
  comoPropietario<{ anterior: Record<string, unknown> }>(
    `select anterior from core.auditoria where recurso = 'planilla.grupos-de-pago' and accion = $1 and registro_id = $2`,
    [accion, id],
  );

beforeAll(async () => {
  const modulos = ['terceros', 'planilla'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Grupos', usuario: 'propietariogrupos', modulos });
  otraCuenta = await darDeAltaCuenta(entorno, { nombre: 'Grupos ajena', usuario: 'propietariogruposajena', modulos });
});

describe('grupos de pago por API', () => {
  it('se registran, se listan y se cambian', async () => {
    const creado = await cuenta.propietario.post(RUTA, datos());
    const id = creado.cuerpo.id;
    const cambiado = await cuenta.propietario.put(`${RUTA}/${id}`, datos({ codigo: 'CAMBIADO', nombre: 'Cambiado' }));

    expect(creado.estado).toBe(201);
    expect((await cuenta.propietario.get(`${RUTA}/${id}`)).cuerpo).toEqual(cambiado.cuerpo);
    expect((await cuenta.propietario.get(RUTA)).cuerpo).toContainEqual(cambiado.cuerpo);
    expect(cambiado.cuerpo).toMatchObject({ codigo: 'CAMBIADO', localidadId: null });
  });

  it('se inactivan sin perder sus datos, con su rastro', async () => {
    const creado = await cuenta.propietario.post(RUTA, datos());
    const inactivo = await cuenta.propietario.put(
      `${RUTA}/${creado.cuerpo.id}`,
      datos({ ...creado.cuerpo, activo: false }),
    );

    expect(inactivo.cuerpo).toEqual({ ...creado.cuerpo, activo: false });
    expect((await rastro('inactivar', creado.cuerpo.id)).length).toBe(1);
  });

  it('rechaza el código con minúsculas y el repetido', async () => {
    const creado = await cuenta.propietario.post(RUTA, datos());

    expect((await cuenta.propietario.post(RUTA, datos({ codigo: 'con espacios' }))).estado).toBe(400);
    expect((await cuenta.propietario.post(RUTA, datos({ codigo: creado.cuerpo.codigo }))).estado).toBe(409);
  });

  it('se elimina solo con su permiso y deja el rastro con el grupo como estaba', async () => {
    const creado = await cuenta.propietario.post(RUTA, datos());
    const lector = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Sin',
      apellidos: 'Eliminar',
      permisos: ['planilla.grupos-de-pago.ver', 'planilla.grupos-de-pago.editar'],
    });

    expect((await lector.delete(`${RUTA}/${creado.cuerpo.id}`)).estado).toBe(403);
    expect((await cuenta.propietario.delete(`${RUTA}/${creado.cuerpo.id}`)).estado).toBe(204);
    expect((await cuenta.propietario.get(`${RUTA}/${creado.cuerpo.id}`)).estado).toBe(404);
    expect((await rastro('eliminar', creado.cuerpo.id))[0]?.anterior).toMatchObject({ codigo: creado.cuerpo.codigo });
  });

  it('otra cuenta no los ve', async () => {
    const ajeno = await otraCuenta.propietario.post(RUTA, datos());

    expect((await cuenta.propietario.get(`${RUTA}/${ajeno.cuerpo.id}`)).estado).toBe(404);
    expect((await otraCuenta.propietario.get(RUTA)).cuerpo).toEqual([ajeno.cuerpo]);
  });

  it('lo exportado se puede revisar para importarlo de nuevo', async () => {
    await cuenta.propietario.post(RUTA, datos());
    const exportado = await cuenta.propietario.get(`${RUTA}/exportar`);

    const revision = await cuenta.propietario.subirImagen('POST', `${RUTA}/importar?ensayo=true`, {
      nombreArchivo: 'grupos-de-pago.xlsx',
      tipoMime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      contenido: exportado.cuerpo,
    });

    expect(exportado.estado).toBe(200);
    expect(revision.cuerpo).toMatchObject({ guardado: false, filas: expect.any(Number) });
  });

  it('para registrar hace falta el permiso de crear', async () => {
    const lector = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Solo',
      apellidos: 'Lectura',
      permisos: ['planilla.grupos-de-pago.ver'],
    });

    expect((await lector.get(RUTA)).estado).toBe(200);
    expect((await lector.post(RUTA, datos())).estado).toBe(403);
    expect((await lector.get(`${RUTA}/exportar`)).estado).toBe(403);
    expect((await lector.get(`${RUTA}/plantilla`)).estado).toBe(403);
  });
});

describe('ventana de accesos a grupos de pago', () => {
  it('quien tiene el permiso de ver solo ve los grupos que le asignaron', async () => {
    const [primero, segundo] = [
      await cuenta.propietario.post(RUTA, datos()),
      await cuenta.propietario.post(RUTA, datos()),
    ];
    const asignador = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Asigna',
      apellidos: 'Grupos',
      permisos: ['planilla.grupos-de-pago.ver', 'planilla.grupos-de-pago.asignar'],
    });
    const lector = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Lee',
      apellidos: 'Grupos',
      permisos: ['planilla.grupos-de-pago.ver'],
    });
    const idLector = await idDe(lector);

    expect((await lector.get(RUTA)).cuerpo).toEqual([]);
    const asignados = await asignador.put(`${ACCESOS}/${idLector}`, { grupoIds: [primero.cuerpo.id] });

    expect(asignados.cuerpo).toEqual({ grupoIds: [primero.cuerpo.id] });
    expect((await lector.get(RUTA)).cuerpo.map((g: { id: string }) => g.id)).toEqual([primero.cuerpo.id]);
    expect((await lector.get(`${RUTA}/${segundo.cuerpo.id}`)).estado).toBe(404);
    expect((await asignador.get(`${ACCESOS}/grupos`)).cuerpo.length).toBeGreaterThanOrEqual(2);
    expect((await lector.get(`${ACCESOS}/grupos`)).estado).toBe(403);
  });

  it('asignar y quitar dejan su rastro y el que crea un grupo queda con acceso', async () => {
    const creado = await cuenta.propietario.post(RUTA, datos());
    const quien = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Con',
      apellidos: 'Rastro',
      permisos: ['planilla.grupos-de-pago.ver', 'planilla.grupos-de-pago.crear'],
    });
    const propio = await quien.post(RUTA, datos());

    await cuenta.propietario.put(`${ACCESOS}/${await idDe(quien)}`, { grupoIds: [creado.cuerpo.id, propio.cuerpo.id] });
    await cuenta.propietario.put(`${ACCESOS}/${await idDe(quien)}`, { grupoIds: [propio.cuerpo.id] });

    expect((await quien.get(RUTA)).cuerpo.map((g: { id: string }) => g.id)).toEqual([propio.cuerpo.id]);
    expect((await rastro('quitar', creado.cuerpo.id)).length).toBe(0);
    const quitados = await comoPropietario(
      `select 1 from core.auditoria where recurso = 'planilla.accesos-a-grupos-de-pago' and accion = 'quitar' and registro_id = $1`,
      [creado.cuerpo.id],
    );
    expect(quitados.length).toBe(1);
  });

  it('un grupo de otra cuenta no se puede asignar', async () => {
    const ajeno = await otraCuenta.propietario.post(RUTA, datos());

    const respuesta = await cuenta.propietario.put(`${ACCESOS}/${await idDe(cuenta.propietario)}`, {
      grupoIds: [ajeno.cuerpo.id],
    });

    expect(respuesta.estado).toBe(404);
  });
});

describe('el día de descanso del grupo', () => {
  const mensual = (cambios: Record<string, unknown> = {}) =>
    datos({ periodicidad: 'mensual', fechaAncla: undefined, ...cambios });
  const conNovedadDeSemanaUsada = (grupoId: string) =>
    comoPropietario(`update planilla.grupos_de_pago set fecha_ancla = '2026-08-01' where id = $1`, [grupoId]);

  it('en un mensual se guarda el domingo por omisión y no la fecha que se mande', async () => {
    const creado = await cuenta.propietario.post(RUTA, datos({ periodicidad: 'mensual', fechaAncla: '2026-08-01' }));

    expect(creado.cuerpo).toMatchObject({ diaDeDescanso: 0, fechaAncla: '2024-01-01' });
  });

  it('se cambia mientras nadie haya usado la semana', async () => {
    const creado = await cuenta.propietario.post(RUTA, mensual());

    const cambiado = await cuenta.propietario.put(`${RUTA}/${creado.cuerpo.id}`, mensual({ diaDeDescanso: 3 }));

    expect(cambiado.cuerpo).toMatchObject({ diaDeDescanso: 3, fechaAncla: '2024-01-04' });
  });

  it('un semanal necesita la fecha y dice qué día descansa', async () => {
    const sinFecha = await cuenta.propietario.post(RUTA, datos({ fechaAncla: undefined }));
    const conSabado = await cuenta.propietario.post(RUTA, datos({ fechaAncla: '2026-01-03' }));

    expect(sinFecha.cuerpo.error?.codigo).toBe('grupo_de_pago_invalido');
    expect(conSabado.cuerpo).toMatchObject({ diaDeDescanso: 5, fechaAncla: '2026-01-03' });
  });

  it('la migración corrige a domingo un mensual sin planillas ni goces', async () => {
    const creado = await cuenta.propietario.post(RUTA, mensual());
    await conNovedadDeSemanaUsada(creado.cuerpo.id);
    const migracion = await readFile(
      new URL('../modulos/planilla/migraciones/0208_vac2a_grupo_y_septimo.sql', import.meta.url),
      'utf8',
    );
    const correccion = migracion
      .split('--> statement-breakpoint')
      .find((parte) => /update planilla\.grupos/i.test(parte));

    await comoPropietario(correccion!, []);

    expect((await cuenta.propietario.get(`${RUTA}/${creado.cuerpo.id}`)).cuerpo.fechaAncla).toBe('2024-01-01');
  });
});
