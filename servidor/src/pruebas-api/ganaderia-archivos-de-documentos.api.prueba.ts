/**
 * Archivo (foto o PDF) de los documentos de respaldo de una baja (GAN-AR): subir, reemplazar, abrir con cabeceras
 * seguras, solo por la ruta de su dueño y con el permiso de su dueño, borrado al quitar el documento y otra cuenta.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { crearArchivoDeTexto, crearImagenPng } from './soporte/imagenes.js';

const BAJAS = '/api/ganaderia/bajas';
const VENTAS = '/api/ganaderia/ventas';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let ajena: CuentaDePrueba;
let finca: string;
let contador = 0;

/** Una muerte con un acta notarial sin archivo; devuelve la baja y el documento. */
async function bajaConActa(): Promise<{ bajaId: string; documentoId: string }> {
  const animal = await cuenta.propietario.post('/api/ganaderia/animales', {
    arete: `AR${++contador}`,
    especie: 'bovino',
    sexo: 'hembra',
    proposito: 'cria',
    categoria: 'vaca',
    fechaDeNacimiento: '2025-03-01',
    fierroAjeno: 'Fierro X',
    fechaDeAlta: '2026-02-01',
    localidadId: finca,
  });
  expect(animal.estado, JSON.stringify(animal.cuerpo)).toBe(201);
  const baja = await cuenta.propietario.post(BAJAS, {
    animalId: animal.cuerpo.animal.id,
    fecha: '2026-03-01',
    tipo: 'muerte',
    causa: 'enfermedad',
  });
  const bajaId = baja.cuerpo.baja.id as string;
  const acta = { clase: 'acta_notarial', numero: `A-${contador}`, fecha: '2026-03-02', emitidoPor: 'Notario' };
  const documento = await cuenta.propietario.post(`${BAJAS}/${bajaId}/documentos`, acta);
  expect(documento.estado, JSON.stringify(documento.cuerpo)).toBe(201);
  return { bajaId, documentoId: documento.cuerpo.id as string };
}

const subir = async (ruta: string, usuario = cuenta.propietario) =>
  usuario.subirImagen('POST', ruta, await crearImagenPng(80, 60));

const archivosDe = (id: string) => comoPropietario('select 1 from core.archivos where id = $1', [id]);

beforeAll(async () => {
  const modulos = ['terceros', 'parcelas', 'ganaderia'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Archivos de actas', usuario: 'propietarioardoc', modulos });
  ajena = await darDeAltaCuenta(entorno, { nombre: 'Archivos de actas ajena', usuario: 'propietarioardocaj', modulos });
  finca = await crearLocalidadDePrueba(cuenta.propietario, 'ARD-1');
});

describe('el archivo de un documento de respaldo', () => {
  it('se sube, se abre con cabeceras seguras, se reemplaza y queda del recurso de los documentos', async () => {
    const { bajaId, documentoId } = await bajaConActa();
    const ruta = `${BAJAS}/${bajaId}/documentos/${documentoId}/archivo`;

    const primero = await subir(ruta);
    const segundo = await subir(ruta);
    const abierto = await cuenta.propietario.get(ruta);

    expect(primero.estado, JSON.stringify(primero.cuerpo)).toBe(200);
    expect(segundo.cuerpo.archivoId).not.toBe(primero.cuerpo.archivoId);
    expect(await archivosDe(primero.cuerpo.archivoId)).toHaveLength(0);
    expect(abierto.estado).toBe(200);
    expect(abierto.cabeceras['content-type']).toBe('image/webp');
    expect(abierto.cabeceras['content-disposition']).toMatch(/^inline; filename="acta-notarial-[0-9a-f]{8}\.webp"$/);
    expect(abierto.cabeceras['x-content-type-options']).toBe('nosniff');
    expect(abierto.cabeceras['content-security-policy']).toContain('sandbox');
    const [archivo] = await comoPropietario<{ recurso_dueno: string }>(
      'select recurso_dueno from core.archivos where id = $1',
      [segundo.cuerpo.archivoId],
    );
    expect(archivo?.recurso_dueno).toBe('ganaderia.documentos');
    expect((await cuenta.propietario.get(`/api/archivos/${segundo.cuerpo.archivoId}`)).estado).toBe(404);
    const lista = await cuenta.propietario.get(`${BAJAS}/${bajaId}/documentos`);
    expect(lista.cuerpo[0].archivoId).toBe(segundo.cuerpo.archivoId);
    const entradas = await comoPropietario<{ anterior: { habiaArchivo: boolean } }>(
      "select anterior from core.auditoria where recurso = 'ganaderia.documentos' and accion = 'adjuntar' and registro_id = $1 order by creado_en",
      [documentoId],
    );
    expect(entradas.map((e) => e.anterior.habiaArchivo)).toEqual([false, true]);
  });

  it('solo se llega a él por la ruta de su dueño; el documento de una baja no sale por una venta', async () => {
    const { bajaId, documentoId } = await bajaConActa();
    await subir(`${BAJAS}/${bajaId}/documentos/${documentoId}/archivo`);
    const otraBaja = (await bajaConActa()).bajaId;

    const porVenta = await cuenta.propietario.get(`${VENTAS}/${bajaId}/documentos/${documentoId}/archivo`);
    const porOtraBaja = await cuenta.propietario.get(`${BAJAS}/${otraBaja}/documentos/${documentoId}/archivo`);
    const subirPorOtraBaja = await subir(`${BAJAS}/${otraBaja}/documentos/${documentoId}/archivo`);

    expect(porVenta.estado).toBe(404);
    expect(porOtraBaja.estado).toBe(404);
    expect(subirPorOtraBaja.estado).toBe(404);
  });

  it('quitar el documento borra su archivo; sin archivo, abrir es un 404 claro; un texto se rechaza', async () => {
    const { bajaId, documentoId } = await bajaConActa();
    const ruta = `${BAJAS}/${bajaId}/documentos/${documentoId}/archivo`;

    const vacio = await cuenta.propietario.get(ruta);
    const texto = await cuenta.propietario.subirImagen('POST', ruta, crearArchivoDeTexto());
    const archivoId = (await subir(ruta)).cuerpo.archivoId as string;
    const quitado = await cuenta.propietario.delete(`${BAJAS}/${bajaId}/documentos/${documentoId}`);

    expect(vacio.cuerpo.error.codigo).toBe('documento_adjunto_inexistente');
    expect(texto.estado).toBe(400);
    expect(quitado.estado).toBe(204);
    expect(await archivosDe(archivoId)).toHaveLength(0);
  });

  it('subir pide el permiso de escribir del dueño, abrir el de ver y la finca del animal; otra cuenta no ve nada', async () => {
    const { bajaId, documentoId } = await bajaConActa();
    const ruta = `${BAJAS}/${bajaId}/documentos/${documentoId}/archivo`;
    await subir(ruta);
    const lector = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Lector',
      apellidos: 'Deactas',
      permisos: ['ganaderia.bajas.ver'],
    });
    const sin = await crearUsuarioConPermisos(entorno, cuenta, { nombres: 'Sin', apellidos: 'Deactas', permisos: [] });

    // Con el permiso pero sin acceso a la finca del animal, el documento no existe para él (RLS: documento, baja, animal, finca).
    expect((await lector.get(ruta)).estado).toBe(404);
    expect((await subir(ruta, lector)).estado).toBe(403);
    expect((await sin.get(ruta)).estado).toBe(403);
    expect((await ajena.propietario.get(ruta)).estado).toBe(404);
    expect((await subir(ruta, ajena.propietario)).estado).toBe(404);
  });
});
