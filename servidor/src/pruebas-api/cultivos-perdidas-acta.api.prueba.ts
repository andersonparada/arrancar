/**
 * El acta de una pérdida (CU-AR, CU-P25): subir, reemplazar sin borrar la anterior, abrir solo por la ruta del módulo,
 * permisos, pérdida anulada y el archivo de otro dueño, que la base rechaza.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { crearArticuloDe, crearReferencias } from './cultivos.soporte.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  RUTA_DE_CICLOS,
  armarEscenarioDeSiembras,
  crearParcelaSembrable,
  cuerpoDeCiclo,
  type EscenarioDeSiembras,
} from './soporte/escenario-de-ciclos.js';
import { crearBodega, entrada } from './soporte/escenario-de-kardex.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { crearImagenPng } from './soporte/imagenes.js';

const RUTA = '/api/cultivos/perdidas';
const entorno = usarEntornoApi();
let escenario: EscenarioDeSiembras;
let propietario: ClienteApi;
let cicloId = '';
let parcelaId = '';

const acta = (id: string, consulta = '') => `${RUTA}/${id}/acta${consulta}`;

const subir = async (cliente: ClienteApi, id: string, consulta = '') =>
  cliente.subirImagen('POST', acta(id, consulta), await crearImagenPng(60, 40));

async function nuevaPerdida(soporte = 'ninguno'): Promise<string> {
  const creada = await propietario.post(RUTA, {
    ...{ cicloId, fecha: '2026-09-15', causa: 'granizo', porcentaje: '10', soporte },
    parcelas: [{ parcelaId, superficieM2: '100' }],
  });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  return creada.cuerpo.id as string;
}

const archivoDe = async (id: string) =>
  (
    await comoPropietario<{ archivo_id: string; archivo_sha256: string }>(
      'select archivo_id, archivo_sha256 from cultivos.perdidas where id = $1',
      [id],
    )
  )[0]!;

beforeAll(async () => {
  escenario = await armarEscenarioDeSiembras(entorno, 'propietarioactas');
  propietario = escenario.cuenta.propietario;
  parcelaId = await crearParcelaSembrable(escenario, { codigo: 'PA-1', uso: 'cultivo_anual' });
  cicloId = (await propietario.post(RUTA_DE_CICLOS, cuerpoDeCiclo(escenario, parcelaId, { codigo: 'ACTA-1' }))).cuerpo
    .id as string;
  const referencias = await crearReferencias(propietario);
  const bodegaId = await crearBodega(propietario);
  const insumoId = await crearArticuloDe(escenario.cuenta, referencias, { tipoDeInventario: 'materia_prima' });
  await entrada(propietario, {
    ...{ bodegaId, fecha: '2026-03-01' },
    renglones: [{ articuloId: insumoId, cantidad: '100', costoTotal: '200.00' }],
  });
  const rubro = await propietario.post('/api/cultivos/rubros', { nombre: 'Insumos de acta', orden: 1, activo: true });
  const aplicada = await propietario.post('/api/cultivos/aplicaciones', {
    ...{ cicloId, fecha: '2026-05-10', bodegaId, rubroId: rubro.cuerpo.id },
    renglones: [{ articuloId: insumoId, cantidad: '50' }],
  });
  expect(aplicada.estado, JSON.stringify(aplicada.cuerpo)).toBe(201);
});

describe('el acta de una pérdida por API', () => {
  it('se sube, se abre con cabeceras seguras y no sale por /archivos', async () => {
    const id = await nuevaPerdida();
    expect((await propietario.get(acta(id))).estado).toBe(404);

    const subida = await subir(propietario, id);

    expect(subida.estado, JSON.stringify(subida.cuerpo)).toBe(200);
    expect(subida.cuerpo).toMatchObject({ tieneActa: true, soporte: 'ninguno' });
    const abierta = await propietario.get(acta(id));
    expect(abierta.estado).toBe(200);
    expect(abierta.cabeceras['content-disposition']).toMatch(/^inline; filename="acta-de-perdida(-\d{4})?-\d+\.webp"$/);
    expect(abierta.cabeceras['x-content-type-options']).toBe('nosniff');
    expect((await propietario.get(`/api/archivos/${(await archivoDe(id)).archivo_id}`)).estado).toBe(404);
  });

  it('al reemplazar conserva la anterior y la auditoría dice cuál era, con su huella', async () => {
    const id = await nuevaPerdida('acta_notarial');
    await subir(propietario, id);
    const primera = await archivoDe(id);

    const otra = await subir(propietario, id, '?referencia=Acta%2027');

    expect(otra.cuerpo).toMatchObject({ referenciaDelSoporte: 'Acta 27', soporte: 'acta_notarial' });
    expect((await archivoDe(id)).archivo_id).not.toBe(primera.archivo_id);
    const conservada = await comoPropietario('select 1 from core.archivos where id = $1', [primera.archivo_id]);
    expect(conservada).toHaveLength(1);
    const filas = await comoPropietario<{ anterior: Record<string, unknown> }>(
      "select anterior from core.auditoria where recurso = 'cultivos.perdidas' and accion = 'adjuntar' and registro_id = $1 order by creado_en",
      [id],
    );
    expect(filas[1]!.anterior).toMatchObject({ archivoId: primera.archivo_id, sha256: primera.archivo_sha256 });
  });

  it('anulada conserva su acta y no admite otra; no existe quitarla', async () => {
    const id = await nuevaPerdida();
    await subir(propietario, id);
    await propietario.post(`${RUTA}/${id}/anular`, { motivo: 'Se anotó dos veces' });

    const otra = await subir(propietario, id);

    expect(otra.cuerpo.error.codigo).toBe('perdida_anulada');
    expect((await propietario.get(acta(id))).estado).toBe(200);
    expect((await propietario.delete(acta(id))).estado).toBe(404);
  });

  it('subir pide perdidas.anular y abrir perdidas.ver; el soporte «ninguno» no se declara', async () => {
    const id = await nuevaPerdida();
    const lector = await crearUsuarioConPermisos(entorno, escenario.cuenta, {
      nombres: 'Lee',
      apellidos: 'Actas',
      permisos: ['cultivos.perdidas.ver', 'cultivos.perdidas.crear'],
    });
    await subir(propietario, id);
    const usuarioId = (await lector.get('/api/sesion')).cuerpo.usuario.id as string;
    const acceso = await propietario.put(`/api/empresas/localidades/accesos/${usuarioId}`, {
      localidadIds: [escenario.localidadId],
    });

    expect(acceso.estado, JSON.stringify(acceso.cuerpo)).toBe(200);
    expect((await subir(lector, id)).estado).toBe(403);
    expect((await lector.get(acta(id))).estado).toBe(200);
    expect((await subir(propietario, id, '?soporte=ninguno')).estado).toBe(400);
  });

  it('la base no deja colgar de una pérdida un archivo de otro dueño', async () => {
    const id = await nuevaPerdida();
    await subir(propietario, id);
    const { archivo_id } = await archivoDe(id);
    await comoPropietario("update core.archivos set recurso_dueno = 'bancos.conciliaciones' where id = $1", [
      archivo_id,
    ]);
    const otra = await nuevaPerdida();

    await expect(
      comoPropietario('update cultivos.perdidas set archivo_id = $2, archivo_sha256 = $3 where id = $1', [
        otra,
        archivo_id,
        'a'.repeat(64),
      ]),
    ).rejects.toThrow(/no es un acta de pérdida/);
  });
});
