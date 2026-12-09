import { beforeAll, describe, expect, it } from 'vitest';
import { auditoriaDe } from './cultivos.soporte.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const RUTA = '/api/cultivos/rubros';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let otraCuenta: CuentaDePrueba;

const datos = (cambios: Record<string, unknown> = {}) => ({
  nombre: 'Registro de prueba',
  orden: 7,
  activo: true,
  ...cambios,
});

beforeAll(async () => {
  const modulos = ['terceros', 'libro-de-compras', 'inventarios', 'parcelas', 'cultivos'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Generada', usuario: 'propietariogenerado', modulos });
  otraCuenta = await darDeAltaCuenta(entorno, { nombre: 'Ajena', usuario: 'propietarioajeno', modulos });
});

describe('rubros por API', () => {
  it('se registran, se listan y se cambian', async () => {
    const creado = await cuenta.propietario.post(RUTA, datos());
    const id = creado.cuerpo.id;
    const cambiado = await cuenta.propietario.put(`${RUTA}/${id}`, datos({ nombre: 'Registro cambiado' }));

    expect(creado.estado).toBe(201);
    expect((await cuenta.propietario.get(`${RUTA}/${id}`)).cuerpo).toEqual(cambiado.cuerpo);
    expect((await cuenta.propietario.get(RUTA)).cuerpo).toContainEqual(cambiado.cuerpo);
    expect(cambiado.cuerpo.nombre).toBe('Registro cambiado');
  });

  it('se inactivan sin perder sus datos', async () => {
    const creado = await cuenta.propietario.post(RUTA, datos());
    const inactivo = await cuenta.propietario.put(`${RUTA}/${creado.cuerpo.id}`, datos({ activo: false }));

    expect(inactivo.cuerpo).toEqual({ ...creado.cuerpo, activo: false });
  });

  it('otra cuenta no los ve', async () => {
    const ajeno = await otraCuenta.propietario.post(RUTA, datos());

    expect((await cuenta.propietario.get(`${RUTA}/${ajeno.cuerpo.id}`)).estado).toBe(404);
    expect((await otraCuenta.propietario.get(RUTA)).cuerpo).toContainEqual(ajeno.cuerpo);
  });

  it('lo exportado se puede revisar para importarlo de nuevo', async () => {
    await cuenta.propietario.post(RUTA, datos());
    const exportado = await cuenta.propietario.get(`${RUTA}/exportar`);

    const revision = await cuenta.propietario.subirImagen('POST', `${RUTA}/importar?ensayo=true`, {
      nombreArchivo: 'rubros.xlsx',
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
      permisos: ['cultivos.rubros.ver'],
    });

    expect((await lector.get(RUTA)).estado).toBe(200);
    expect((await lector.post(RUTA, datos())).estado).toBe(403);
    expect((await lector.get(`${RUTA}/exportar`)).estado).toBe(403);
    expect((await lector.get(`${RUTA}/plantilla`)).estado).toBe(403);
  });

  it('se elimina con rastro y no se vuelve a encontrar', async () => {
    const creado = await cuenta.propietario.post(RUTA, datos({ nombre: 'Rubro para eliminar' }));
    const id = creado.cuerpo.id;

    const eliminado = await cuenta.propietario.delete(`${RUTA}/${id}`);

    expect(eliminado.estado).toBe(204);
    expect((await cuenta.propietario.get(`${RUTA}/${id}`)).estado).toBe(404);
    expect((await auditoriaDe(id)).map((e) => e.accion)).toEqual(['eliminar']);
  });

  it('no se elimina si tiene tipos de labor', async () => {
    const rubro = await cuenta.propietario.post(RUTA, datos({ nombre: 'Rubro con labores' }));
    await cuenta.propietario.post('/api/cultivos/tipos-de-labor', {
      nombre: 'Labor del rubro',
      rubroId: rubro.cuerpo.id,
      aplicaInsumos: false,
      esCosecha: false,
      esTransformacion: false,
      activo: true,
    });

    const respuesta = await cuenta.propietario.delete(`${RUTA}/${rubro.cuerpo.id}`);

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('rubro_en_uso');
    expect((await cuenta.propietario.get(`${RUTA}/${rubro.cuerpo.id}`)).estado).toBe(200);
  });

  it('eliminar exige su permiso y la otra cuenta no puede', async () => {
    const creado = await cuenta.propietario.post(RUTA, datos({ nombre: 'Rubro protegido' }));
    const editor = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Sin eliminar rubros',
      apellidos: 'Prueba',
      permisos: ['cultivos.rubros.ver', 'cultivos.rubros.editar'],
    });

    expect((await editor.delete(`${RUTA}/${creado.cuerpo.id}`)).estado).toBe(403);
    expect((await otraCuenta.propietario.delete(`${RUTA}/${creado.cuerpo.id}`)).estado).toBe(404);
  });
});
