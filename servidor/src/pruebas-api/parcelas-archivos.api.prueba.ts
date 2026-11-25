/**
 * Plano de la medición y documento del contrato (PA-AR): subir, reemplazar, abrir con cabeceras seguras, auditoría
 * `adjuntar`, medición o contrato anulados, borrado con el registro, permisos, alcance por localidad y otra cuenta.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  RUTA_DE_CONTRATOS,
  crearParcelaDePrueba,
  crearTerceroDePrueba,
  cuerpoDeContrato,
} from './soporte/escenario-de-contratos.js';
import {
  RUTA_DE_PARCELAS,
  crearLocalidadDePrueba,
  cuerpoDeMedicion,
  tipoDeParcelaDePrueba,
} from './soporte/escenario-de-parcelas.js';
import { crearImagenPng } from './soporte/imagenes.js';

const MEDICIONES = '/api/parcelas/mediciones';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let ajena: CuentaDePrueba;
let encargado: ClienteApi;
let lector: ClienteApi;
let base: { localidadId: string; contraparteId: string; tipoId: string };
let contador = 0;

const subir = async (usuario: ClienteApi, ruta: string, ancho = 80) =>
  usuario.subirImagen('POST', ruta, await crearImagenPng(ancho, 60));

const archivosDe = (id: string) => comoPropietario('select 1 from core.archivos where id = $1', [id]);

/** Una parcela con una medición; devuelve sus ids. */
async function parcelaConMedicion(usuario = cuenta.propietario, localidadId = base.localidadId) {
  const parcelaId = await crearParcelaDePrueba(usuario, { localidadId, tipoId: base.tipoId }, `AR-${++contador}`);
  const ficha = await usuario.post(`${RUTA_DE_PARCELAS}/${parcelaId}/mediciones`, cuerpoDeMedicion());
  expect(ficha.estado, JSON.stringify(ficha.cuerpo)).toBe(201);
  return { parcelaId, medicionId: ficha.cuerpo.mediciones[0].id as string };
}

async function contratoNuevo(cambios: Record<string, unknown> = {}) {
  const parcelaId = await crearParcelaDePrueba(
    cuenta.propietario,
    { localidadId: base.localidadId, tipoId: base.tipoId },
    `ARC-${++contador}`,
  );
  const creado = await cuenta.propietario.post(
    RUTA_DE_CONTRATOS,
    cuerpoDeContrato(
      { ...base, parcelaIds: [parcelaId] },
      { fechaDeInicio: '2027-01-01', fechaDeFin: '2027-12-31', ...cambios },
    ),
  );
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  return creado.cuerpo.id as string;
}

beforeAll(async () => {
  const modulos = ['terceros', 'parcelas'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Archivos de parcelas', usuario: 'propietarioarchpar', modulos });
  ajena = await darDeAltaCuenta(entorno, { nombre: 'Archivos ajena', usuario: 'propietarioarchparaj', modulos });
  encargado = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Encargado',
    apellidos: 'Dearchivospar',
    permisos: [
      ...['ver', 'crear', 'editar'].map((accion) => `parcelas.contratos.${accion}`),
      'parcelas.mediciones.crear',
      'parcelas.parcelas.ver',
      'parcelas.parcelas.crear',
      'parcelas.tipos-de-parcela.ver',
      'empresas.localidades.ver',
      'empresas.localidades.crear',
      'empresas.tipos-de-localidad.ver',
    ],
  });
  lector = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Lector',
    apellidos: 'Dearchivospar',
    permisos: ['parcelas.parcelas.ver', 'parcelas.contratos.ver'],
  });
  base = {
    localidadId: await crearLocalidadDePrueba(cuenta.propietario, 'ARP-1'),
    contraparteId: await crearTerceroDePrueba(cuenta.propietario, 'Arrendador de archivos'),
    tipoId: await tipoDeParcelaDePrueba(cuenta.propietario),
  };
});

describe('el plano de la medición', () => {
  it('se sube, se sirve con cabeceras seguras, se reemplaza y no sale por /archivos', async () => {
    const { medicionId, parcelaId } = await parcelaConMedicion();

    const primero = await subir(cuenta.propietario, `${MEDICIONES}/${medicionId}/archivo`);
    const segundo = await subir(cuenta.propietario, `${MEDICIONES}/${medicionId}/archivo`, 90);
    const abierto = await cuenta.propietario.get(`${MEDICIONES}/${medicionId}/archivo`);

    expect(primero.estado, JSON.stringify(primero.cuerpo)).toBe(200);
    const idAnterior = primero.cuerpo.mediciones[0].archivoId as string;
    const idActual = segundo.cuerpo.mediciones[0].archivoId as string;
    expect(idActual).not.toBe(idAnterior);
    expect(await archivosDe(idAnterior)).toHaveLength(0);
    expect(abierto.estado).toBe(200);
    expect(abierto.cabeceras['content-disposition']).toBe('inline; filename="plano-de-la-medicion.webp"');
    expect(abierto.cabeceras['cache-control']).toBe('private, no-store');
    expect((await cuenta.propietario.get(`/api/archivos/${idActual}`)).estado).toBe(404);
    const [archivo] = await comoPropietario<{ recurso_dueno: string }>(
      'select recurso_dueno from core.archivos where id = $1',
      [idActual],
    );
    expect(archivo?.recurso_dueno).toBe('parcelas.mediciones');
    const entradas = await comoPropietario<{ anterior: { habiaArchivo: boolean } }>(
      "select anterior from core.auditoria where recurso = 'parcelas.mediciones' and accion = 'adjuntar' and registro_id = $1 order by creado_en",
      [medicionId],
    );
    expect(entradas.map((e) => e.anterior.habiaArchivo)).toEqual([false, true]);
    expect((await cuenta.propietario.get(`${RUTA_DE_PARCELAS}/${parcelaId}`)).cuerpo.mediciones[0].archivoId).toBe(
      idActual,
    );
  });

  it('una medición anulada conserva su plano, no recibe otro y su parcela se elimina con él', async () => {
    const { medicionId, parcelaId } = await parcelaConMedicion();
    const subido = await subir(cuenta.propietario, `${MEDICIONES}/${medicionId}/archivo`);
    const archivoId = subido.cuerpo.mediciones[0].archivoId as string;

    const anulada = await cuenta.propietario.post(`${MEDICIONES}/${medicionId}/anular`, { motivo: 'Error' });
    const otro = await subir(cuenta.propietario, `${MEDICIONES}/${medicionId}/archivo`);
    const sigueAbierto = await cuenta.propietario.get(`${MEDICIONES}/${medicionId}/archivo`);
    const eliminada = await cuenta.propietario.delete(`${RUTA_DE_PARCELAS}/${parcelaId}`);

    expect(anulada.estado).toBe(200);
    expect(otro.estado).toBe(422);
    expect(otro.cuerpo.error.codigo).toBe('medicion_ya_anulada');
    expect(sigueAbierto.estado).toBe(200);
    expect(eliminada.estado).toBe(204);
    expect(await archivosDe(archivoId)).toHaveLength(0);
  });

  it('sin plano no hay qué abrir; sin archivo adjunto o con una medición inexistente, se rechaza', async () => {
    const { medicionId } = await parcelaConMedicion();

    const vacio = await cuenta.propietario.get(`${MEDICIONES}/${medicionId}/archivo`);
    const sinArchivo = await cuenta.propietario.enviarCrudo(
      `${MEDICIONES}/${medicionId}/archivo`,
      Buffer.from('--x--\r\n'),
      'multipart/form-data; boundary=x',
    );
    const inexistente = await subir(cuenta.propietario, `${MEDICIONES}/${crypto.randomUUID()}/archivo`);

    expect([vacio.estado, sinArchivo.estado, inexistente.estado]).toEqual([404, 400, 404]);
  });

  it('sin permiso de crear no se sube (403); sin la localidad, otra cuenta o sin alcance no se encuentra (404)', async () => {
    const { medicionId } = await parcelaConMedicion();
    await subir(cuenta.propietario, `${MEDICIONES}/${medicionId}/archivo`);

    const respuestas = [
      await lector.get(`${MEDICIONES}/${medicionId}/archivo`),
      await subir(lector, `${MEDICIONES}/${medicionId}/archivo`),
      await ajena.propietario.get(`${MEDICIONES}/${medicionId}/archivo`),
      await subir(ajena.propietario, `${MEDICIONES}/${medicionId}/archivo`),
      await encargado.get(`${MEDICIONES}/${medicionId}/archivo`),
      await subir(encargado, `${MEDICIONES}/${medicionId}/archivo`),
    ];

    expect(respuestas.map(({ estado }) => estado)).toEqual([404, 403, 404, 404, 404, 404]);
  });
});

describe('el documento del contrato', () => {
  it('se sube, se sirve, se reemplaza borrando el anterior y deja `adjuntar` en la auditoría', async () => {
    const id = await contratoNuevo();
    const ruta = `${RUTA_DE_CONTRATOS}/${id}/documento`;

    const primero = await subir(cuenta.propietario, ruta);
    const segundo = await subir(cuenta.propietario, ruta, 90);
    const abierto = await cuenta.propietario.get(ruta);

    expect(primero.estado, JSON.stringify(primero.cuerpo)).toBe(200);
    expect(segundo.cuerpo.archivoId).not.toBe(primero.cuerpo.archivoId);
    expect(await archivosDe(primero.cuerpo.archivoId)).toHaveLength(0);
    expect(abierto.cabeceras['content-disposition']).toBe('inline; filename="documento-del-contrato.webp"');
    expect(abierto.cabeceras['x-content-type-options']).toBe('nosniff');
    const entradas = await comoPropietario<{ anterior: { habiaArchivo: boolean } }>(
      "select anterior from core.auditoria where recurso = 'parcelas.contratos' and accion = 'adjuntar' and registro_id = $1 order by creado_en",
      [id],
    );
    expect(entradas.map((e) => e.anterior.habiaArchivo)).toEqual([false, true]);
  });

  it('terminado lo admite; anulado, no; y eliminar el contrato vigente borra su archivo', async () => {
    const terminado = await contratoNuevo();
    await cuenta.propietario.post(`${RUTA_DE_CONTRATOS}/${terminado}/terminar`, {
      fecha: '2027-06-30',
      motivo: 'Venció',
    });
    const anulado = await contratoNuevo();
    await cuenta.propietario.post(`${RUTA_DE_CONTRATOS}/${anulado}/anular`, { motivo: 'Error' });
    const eliminable = await contratoNuevo();
    const archivoId = (await subir(cuenta.propietario, `${RUTA_DE_CONTRATOS}/${eliminable}/documento`)).cuerpo
      .archivoId;

    const enTerminado = await subir(cuenta.propietario, `${RUTA_DE_CONTRATOS}/${terminado}/documento`);
    const enAnulado = await subir(cuenta.propietario, `${RUTA_DE_CONTRATOS}/${anulado}/documento`);
    const eliminado = await cuenta.propietario.delete(`${RUTA_DE_CONTRATOS}/${eliminable}`);

    expect([enTerminado.estado, enAnulado.estado, eliminado.estado]).toEqual([200, 422, 204]);
    expect(enAnulado.cuerpo.error.codigo).toBe('contrato_no_vigente');
    expect(await archivosDe(archivoId)).toHaveLength(0);
  });

  it('sin permiso de editar no se sube (403); sin la localidad, otra cuenta o sin alcance no se encuentra (404)', async () => {
    const id = await contratoNuevo();
    const ruta = `${RUTA_DE_CONTRATOS}/${id}/documento`;
    await subir(cuenta.propietario, ruta);

    const respuestas = [
      await lector.get(ruta),
      await subir(lector, ruta),
      await ajena.propietario.get(ruta),
      await subir(ajena.propietario, ruta),
      await encargado.get(ruta),
      await subir(encargado, ruta),
    ];

    expect(respuestas.map(({ estado }) => estado)).toEqual([404, 403, 404, 404, 404, 404]);
  });

  it('el encargado sube y abre el documento de un contrato de su propia localidad', async () => {
    const localidadId = await crearLocalidadDePrueba(encargado, 'ARP-E');
    const parcelaId = await crearParcelaDePrueba(encargado, { localidadId, tipoId: base.tipoId }, 'ARE-1');
    const creado = await encargado.post(
      RUTA_DE_CONTRATOS,
      cuerpoDeContrato({ ...base, localidadId, parcelaIds: [parcelaId] }),
    );

    const subido = await subir(encargado, `${RUTA_DE_CONTRATOS}/${creado.cuerpo.id}/documento`);
    const abierto = await encargado.get(`${RUTA_DE_CONTRATOS}/${creado.cuerpo.id}/documento`);

    expect([subido.estado, abierto.estado]).toEqual([200, 200]);
  });
});
