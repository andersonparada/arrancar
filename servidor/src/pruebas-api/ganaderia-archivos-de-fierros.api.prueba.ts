/**
 * Imagen y documento del registro del fierro (GAN-AR): subir, reemplazar, abrir con cabeceras seguras, quitar con
 * auditoría, borrado con el fierro, tipo de archivo, permisos y otra cuenta.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { crearArchivoDeTexto, crearImagenPng } from './soporte/imagenes.js';

const RUTA = '/api/ganaderia/fierros';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let ajena: CuentaDePrueba;
let contador = 0;

const nuevoFierro = async (usuario = cuenta.propietario): Promise<string> => {
  const creado = await usuario.post(RUTA, { nombre: `Fierro AR ${++contador}`, activo: true });
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  return creado.cuerpo.id as string;
};

const subir = async (
  fierroId: string,
  cual: 'imagen' | 'documento',
  quien = { ancho: 80, usuario: cuenta.propietario },
) => quien.usuario.subirImagen('POST', `${RUTA}/${fierroId}/${cual}`, await crearImagenPng(quien.ancho, 60));

const archivosDe = (id: string) => comoPropietario('select 1 from core.archivos where id = $1', [id]);

const auditoriaDe = (accion: string, fierroId: string) =>
  comoPropietario<{ anterior: Record<string, unknown> }>(
    "select anterior from core.auditoria where recurso = 'ganaderia.fierros' and accion = $1 and registro_id = $2 order by creado_en",
    [accion, fierroId],
  );

beforeAll(async () => {
  const modulos = ['terceros', 'parcelas', 'ganaderia'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Archivos de fierros', usuario: 'propietarioarfier', modulos });
  ajena = await darDeAltaCuenta(entorno, { nombre: 'Archivos ajena', usuario: 'propietarioarfieraj', modulos });
});

describe('la imagen y el documento del fierro', () => {
  it('se suben, se sirven con cabeceras seguras, se reemplazan y no salen por /archivos', async () => {
    const fierroId = await nuevoFierro();

    const primera = await subir(fierroId, 'imagen');
    const segunda = await subir(fierroId, 'imagen', { ancho: 90, usuario: cuenta.propietario });
    const documento = await subir(fierroId, 'documento');
    const abierta = await cuenta.propietario.get(`${RUTA}/${fierroId}/imagen`);

    expect(primera.estado, JSON.stringify(primera.cuerpo)).toBe(200);
    const anterior = primera.cuerpo.imagenArchivoId as string;
    const actual = segunda.cuerpo.imagenArchivoId as string;
    expect(actual).not.toBe(anterior);
    expect(await archivosDe(anterior)).toHaveLength(0);
    expect(documento.cuerpo).toMatchObject({ imagenArchivoId: actual, documentoArchivoId: expect.any(String) });
    expect(abierta.estado).toBe(200);
    expect(abierta.cabeceras['content-type']).toBe('image/webp');
    expect(abierta.cabeceras['content-disposition']).toBe('inline; filename="imagen-del-fierro.webp"');
    expect(abierta.cabeceras['cache-control']).toBe('private, no-store');
    expect(abierta.cabeceras['x-content-type-options']).toBe('nosniff');
    expect(abierta.cabeceras['content-security-policy']).toContain('sandbox');
    expect((await cuenta.propietario.get(`/api/archivos/${actual}`)).estado).toBe(404);
    const [archivo] = await comoPropietario<{ recurso_dueno: string }>(
      'select recurso_dueno from core.archivos where id = $1',
      [actual],
    );
    expect(archivo?.recurso_dueno).toBe('ganaderia.fierros');
    expect((await auditoriaDe('adjuntar', fierroId)).map((e) => e.anterior)).toEqual([
      { documento: 'imagen', habiaArchivo: false },
      { documento: 'imagen', habiaArchivo: true },
      { documento: 'documento', habiaArchivo: false },
    ]);
  });

  it('el documento se abre por su propia ruta; sin archivo es un 404 claro', async () => {
    const fierroId = await nuevoFierro();

    const vacio = await cuenta.propietario.get(`${RUTA}/${fierroId}/documento`);
    await subir(fierroId, 'documento');
    const abierto = await cuenta.propietario.get(`${RUTA}/${fierroId}/documento`);

    expect(vacio.estado).toBe(404);
    expect(vacio.cuerpo.error.codigo).toBe('documento_adjunto_inexistente');
    expect(abierto.cabeceras['content-disposition']).toBe('inline; filename="documento-del-fierro.webp"');
  });

  it('quitar borra el archivo y deja la auditoría «quitar»; eliminar el fierro borra los que queden', async () => {
    const fierroId = await nuevoFierro();
    const imagen = (await subir(fierroId, 'imagen')).cuerpo.imagenArchivoId as string;
    const documento = (await subir(fierroId, 'documento')).cuerpo.documentoArchivoId as string;

    const quitada = await cuenta.propietario.delete(`${RUTA}/${fierroId}/imagen`);
    const repetida = await cuenta.propietario.delete(`${RUTA}/${fierroId}/imagen`);
    const eliminado = await cuenta.propietario.delete(`${RUTA}/${fierroId}`);

    expect(quitada.estado).toBe(200);
    expect(quitada.cuerpo).toMatchObject({ imagenArchivoId: null, documentoArchivoId: documento });
    expect(repetida.estado).toBe(404);
    expect(await archivosDe(imagen)).toHaveLength(0);
    expect(await auditoriaDe('quitar', fierroId)).toMatchObject([{ anterior: { quitado: 'imagen' } }]);
    expect(eliminado.estado).toBe(204);
    expect(await archivosDe(documento)).toHaveLength(0);
  });

  it('rechaza lo que no es PDF ni foto y la subida sin archivo', async () => {
    const fierroId = await nuevoFierro();

    const texto = await cuenta.propietario.subirImagen('POST', `${RUTA}/${fierroId}/imagen`, crearArchivoDeTexto());
    const vacio = await cuenta.propietario.post(`${RUTA}/${fierroId}/imagen`, {});

    expect(texto.estado).toBe(400);
    expect(vacio.estado).toBeGreaterThanOrEqual(400);
    expect((await cuenta.propietario.get(`${RUTA}/${fierroId}`)).cuerpo.imagenArchivoId).toBeNull();
  });

  it('subir y quitar piden editar, abrir pide ver, y otra cuenta no ve nada', async () => {
    const fierroId = await nuevoFierro();
    await subir(fierroId, 'imagen');
    const lector = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Lector',
      apellidos: 'Defierros',
      permisos: ['ganaderia.fierros.ver'],
    });
    const sin = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Sin',
      apellidos: 'Defierros',
      permisos: [],
    });

    expect((await lector.get(`${RUTA}/${fierroId}/imagen`)).estado).toBe(200);
    expect((await subir(fierroId, 'imagen', { ancho: 80, usuario: lector })).estado).toBe(403);
    expect((await lector.delete(`${RUTA}/${fierroId}/imagen`)).estado).toBe(403);
    expect((await sin.get(`${RUTA}/${fierroId}/imagen`)).estado).toBe(403);
    expect((await ajena.propietario.get(`${RUTA}/${fierroId}/imagen`)).estado).toBe(404);
    expect((await subir(fierroId, 'imagen', { ancho: 80, usuario: ajena.propietario })).estado).toBe(404);
  });
});
