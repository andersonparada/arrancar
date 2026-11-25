/**
 * Escritura del inmueble y documento de sus valores (PA-AR): subir, reemplazar, abrir con cabeceras seguras, auditoría
 * `adjuntar`, borrado con el registro, permisos, alcance por localidad y otra cuenta.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { crearImagenPng } from './soporte/imagenes.js';

const RUTA = '/api/empresas/inmuebles';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let ajena: CuentaDePrueba;
let lector: ClienteApi;
let encargado: ClienteApi;
let localidadDelPropietario: string;
let contador = 0;

const permisosDe = (acciones: string[]) => acciones.map((accion) => `empresas.inmuebles.${accion}`);

const nuevo = (cambios: Record<string, unknown> = {}) => ({
  nombre: `Finca de archivos ${++contador}`,
  situacionRegistral: 'inscrito',
  registro: 'general',
  numeroDeFinca: String(contador),
  folio: '1',
  libro: '1A',
  departamentoRegistral: '01',
  titularidad: 'propia',
  ...cambios,
});

const valor = {
  fuente: 'matricula_fiscal',
  vigenteDesde: '2026-01-01',
  origen: 'avaluo_dicabi',
  valorTotal: '1000.00',
};

async function crearLocalidad(usuario: ClienteApi, codigo: string): Promise<string> {
  const tipos = (await usuario.get('/api/empresas/tipos-de-localidad')).cuerpo as Array<{ id: string }>;
  const creada = await usuario.post('/api/empresas/localidades', {
    codigo,
    nombre: `Localidad ${codigo}`,
    tipoId: tipos[0]!.id,
    codigoEstablecimientoSat: null,
    nombreComercialSat: null,
    departamentoCodigo: null,
    municipioCodigo: null,
    direccion: null,
    activo: true,
  });
  return creada.cuerpo.id as string;
}

const nuevoInmueble = async (cambios: Record<string, unknown> = {}) =>
  (await cuenta.propietario.post(RUTA, nuevo(cambios))).cuerpo.id as string;

const subir = async (usuario: ClienteApi, ruta: string, ancho = 80) =>
  usuario.subirImagen('POST', ruta, await crearImagenPng(ancho, 60));

const archivosDe = (id: string) => comoPropietario('select 1 from core.archivos where id = $1', [id]);

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Archivos de inmuebles', usuario: 'propietarioarchinm' });
  ajena = await darDeAltaCuenta(entorno, { nombre: 'Archivos de inmuebles ajena', usuario: 'propietarioarchinmaj' });
  lector = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Lector',
    apellidos: 'Dearchivos',
    permisos: permisosDe(['ver']),
  });
  encargado = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Encargado',
    apellidos: 'Dearchivos',
    permisos: [...permisosDe(['ver', 'crear', 'editar']), 'empresas.localidades.ver', 'empresas.localidades.crear'],
  });
  await encargado.get('/api/sesion');
  localidadDelPropietario = await crearLocalidad(cuenta.propietario, 'ARCH-P');
});

describe('la escritura del inmueble', () => {
  it('se sube, se sirve con cabeceras seguras y no sale por /archivos', async () => {
    const id = await nuevoInmueble();

    const subida = await subir(cuenta.propietario, `${RUTA}/${id}/escritura`);

    expect(subida.estado, JSON.stringify(subida.cuerpo)).toBe(200);
    expect(subida.cuerpo.escrituraArchivoId).toEqual(expect.any(String));
    const abierta = await cuenta.propietario.get(`${RUTA}/${id}/escritura`);
    expect(abierta.estado).toBe(200);
    expect(abierta.cabeceras['content-disposition']).toBe('inline; filename="escritura-del-inmueble.webp"');
    expect(abierta.cabeceras['cache-control']).toBe('private, no-store');
    expect(abierta.cabeceras['x-content-type-options']).toBe('nosniff');
    const [archivo] = await comoPropietario<{ recurso_dueno: string }>(
      'select recurso_dueno from core.archivos where id = $1',
      [subida.cuerpo.escrituraArchivoId],
    );
    expect(archivo?.recurso_dueno).toBe('empresas.inmuebles');
    expect((await cuenta.propietario.get(`/api/archivos/${subida.cuerpo.escrituraArchivoId}`)).estado).toBe(404);
  });

  it('al reemplazarla borra la anterior y la auditoría deja `adjuntar` con lo que había', async () => {
    const id = await nuevoInmueble();
    const primera = (await subir(cuenta.propietario, `${RUTA}/${id}/escritura`)).cuerpo.escrituraArchivoId;

    const segunda = (await subir(cuenta.propietario, `${RUTA}/${id}/escritura`, 90)).cuerpo.escrituraArchivoId;

    expect(segunda).not.toBe(primera);
    expect(await archivosDe(primera)).toHaveLength(0);
    const entradas = await comoPropietario<{ anterior: { habiaArchivo: boolean } }>(
      "select anterior from core.auditoria where recurso = 'empresas.inmuebles' and accion = 'adjuntar' and registro_id = $1 order by creado_en",
      [id],
    );
    expect(entradas.map((e) => e.anterior.habiaArchivo)).toEqual([false, true]);
  });

  it('sin escritura no hay qué abrir; sin archivo adjunto o con un inmueble inexistente, se rechaza', async () => {
    const id = await nuevoInmueble();

    const vacia = await cuenta.propietario.get(`${RUTA}/${id}/escritura`);
    const sinArchivo = await cuenta.propietario.enviarCrudo(
      `${RUTA}/${id}/escritura`,
      Buffer.from('--x--\r\n'),
      'multipart/form-data; boundary=x',
    );
    const inexistente = await subir(cuenta.propietario, `${RUTA}/${crypto.randomUUID()}/escritura`);

    expect([vacia.estado, sinArchivo.estado, inexistente.estado]).toEqual([404, 400, 404]);
  });

  it('al eliminar el inmueble se borran su escritura y el documento de sus valores', async () => {
    const id = await nuevoInmueble();
    const escritura = (await subir(cuenta.propietario, `${RUTA}/${id}/escritura`)).cuerpo.escrituraArchivoId;
    const creado = await cuenta.propietario.post(`${RUTA}/${id}/valores`, valor);
    const documento = (await subir(cuenta.propietario, `${RUTA}/${id}/valores/${creado.cuerpo.id}/documento`)).cuerpo
      .archivoId;

    const eliminado = await cuenta.propietario.delete(`${RUTA}/${id}`);

    expect(eliminado.estado).toBe(204);
    expect(await archivosDe(escritura)).toHaveLength(0);
    expect(await archivosDe(documento)).toHaveLength(0);
  });
});

describe('el documento del valor', () => {
  it('se sube al valor, se abre, se reemplaza y se borra con el valor', async () => {
    const id = await nuevoInmueble();
    const creado = (await cuenta.propietario.post(`${RUTA}/${id}/valores`, valor)).cuerpo;
    const ruta = `${RUTA}/${id}/valores/${creado.id}/documento`;

    const primero = await subir(cuenta.propietario, ruta);
    const segundo = await subir(cuenta.propietario, ruta, 90);
    const abierto = await cuenta.propietario.get(ruta);

    expect(primero.estado, JSON.stringify(primero.cuerpo)).toBe(200);
    expect(segundo.cuerpo.archivoId).not.toBe(primero.cuerpo.archivoId);
    expect(await archivosDe(primero.cuerpo.archivoId)).toHaveLength(0);
    expect(abierto.cabeceras['content-disposition']).toBe('inline; filename="documento-del-valor.webp"');
    const lista = await cuenta.propietario.get(`${RUTA}/${id}/valores`);
    expect(lista.cuerpo[0].archivoId).toBe(segundo.cuerpo.archivoId);

    expect((await cuenta.propietario.delete(`${RUTA}/${id}/valores/${creado.id}`)).estado).toBe(204);
    expect(await archivosDe(segundo.cuerpo.archivoId)).toHaveLength(0);
  });

  it('un valor de otro inmueble o inexistente no recibe el archivo', async () => {
    const id = await nuevoInmueble();
    const otro = await nuevoInmueble();
    const creado = (await cuenta.propietario.post(`${RUTA}/${id}/valores`, valor)).cuerpo;

    const cruzado = await subir(cuenta.propietario, `${RUTA}/${otro}/valores/${creado.id}/documento`);
    const inexistente = await subir(cuenta.propietario, `${RUTA}/${id}/valores/${crypto.randomUUID()}/documento`);

    expect([cruzado.estado, inexistente.estado]).toEqual([404, 404]);
  });
});

describe('permisos, alcance y otra cuenta', () => {
  it('quien solo ve abre los archivos pero no sube; quien no ve, ni abre', async () => {
    const id = await nuevoInmueble();
    await subir(cuenta.propietario, `${RUTA}/${id}/escritura`);
    const sinPermisos = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Sin',
      apellidos: 'Permisos',
      permisos: ['empresas.localidades.ver'],
    });

    const abre = await lector.get(`${RUTA}/${id}/escritura`);
    const sube = await subir(lector, `${RUTA}/${id}/escritura`);
    const noAbre = await sinPermisos.get(`${RUTA}/${id}/escritura`);

    expect([abre.estado, sube.estado, noAbre.estado]).toEqual([200, 403, 403]);
  });

  it('quien no ve la localidad del inmueble no lo encuentra: ni sube ni abre', async () => {
    const id = await nuevoInmueble({ localidadId: localidadDelPropietario });
    await subir(cuenta.propietario, `${RUTA}/${id}/escritura`);

    const sube = await subir(encargado, `${RUTA}/${id}/escritura`);
    const abre = await encargado.get(`${RUTA}/${id}/escritura`);

    expect([sube.estado, abre.estado]).toEqual([404, 404]);
  });

  it('otra cuenta no sube ni abre archivos de un inmueble ajeno', async () => {
    const id = await nuevoInmueble();
    const valorId = (await cuenta.propietario.post(`${RUTA}/${id}/valores`, valor)).cuerpo.id;
    await subir(cuenta.propietario, `${RUTA}/${id}/escritura`);

    const respuestas = [
      await subir(ajena.propietario, `${RUTA}/${id}/escritura`),
      await ajena.propietario.get(`${RUTA}/${id}/escritura`),
      await subir(ajena.propietario, `${RUTA}/${id}/valores/${valorId}/documento`),
      await ajena.propietario.get(`${RUTA}/${id}/valores/${valorId}/documento`),
    ];

    expect(respuestas.map(({ estado }) => estado)).toEqual([404, 404, 404, 404]);
  });
});
