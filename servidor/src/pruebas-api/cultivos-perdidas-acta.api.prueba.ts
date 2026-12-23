/**
 * El acta de una pérdida (CU-AR, CU-P25): subir, reemplazar sin borrar la anterior, abrir solo por la ruta del módulo,
 * permisos de cada ruta, aislamiento por localidad, empresa y cuenta, pérdida anulada y archivo de otro dueño.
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

const actaPosterior = (id: string, consulta = '') => `${RUTA}/${id}/acta-posterior${consulta}`;

/** La ruta de quien puede anular pérdidas: sube, reemplaza y declara. */
const subir = async (cliente: ClienteApi, id: string, consulta = '') =>
  cliente.subirImagen('POST', actaPosterior(id, consulta), await crearImagenPng(60, 40));

/** La ruta de quien registra pérdidas: solo el primer documento. */
const adjuntar = async (cliente: ClienteApi, id: string, consulta = '') =>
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

let usuarios = 0;

/** Un usuario de la cuenta con esos permisos sobre pérdidas y, si se pide, la localidad del escenario. */
async function usuarioCon(acciones: string[], { conLocalidad = true } = {}) {
  const cliente = await crearUsuarioConPermisos(entorno, escenario.cuenta, {
    nombres: `Acta ${'abcdefghij'[(usuarios += 1)]}`,
    apellidos: 'Permisos',
    permisos: acciones.map((accion) => `cultivos.perdidas.${accion}`),
  });
  const id = (await cliente.get('/api/sesion')).cuerpo.usuario.id as string;
  const darAcceso = async (localidadIds: string[]) => {
    const r = await propietario.put(`/api/empresas/localidades/accesos/${id}`, { localidadIds });
    expect(r.estado, JSON.stringify(r.cuerpo)).toBe(200);
  };
  if (conLocalidad) await darAcceso([escenario.localidadId]);
  return { cliente, darAcceso };
}

/** Lo que no debe cambiar cuando una subida se rechaza. */
const huellaDe = (id: string) =>
  comoPropietario(
    `select archivo_id, archivo_sha256, soporte,
       (select count(*) from core.archivos where recurso_dueno = 'cultivos.perdidas') as archivos,
       (select count(*) from core.auditoria where registro_id = p.id::text and accion = 'adjuntar') as auditorias,
       (select count(*) from core.registro_de_eventos where datos->>'perdidaId' = p.id::text) as eventos
     from cultivos.perdidas p where id = $1`,
    [id],
  );

/** El 404 de una pérdida que no se ve es el de una que no existe, y ninguna subida deja rastro. */
async function exigirInvisible(cliente: ClienteApi, id: string) {
  const antes = await huellaDe(id);
  const inexistente = await cliente.get(acta(crypto.randomUUID()));
  const respuestas = [await cliente.get(acta(id)), await adjuntar(cliente, id), await subir(cliente, id)];
  for (const respuesta of respuestas) {
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(404);
    expect(respuesta.cuerpo).toEqual(inexistente.cuerpo);
  }
  expect(await huellaDe(id)).toEqual(antes);
}

describe('el acta es de su localidad, su empresa y su cuenta', () => {
  let id = '';

  beforeAll(async () => {
    id = await nuevaPerdida();
    await subir(propietario, id);
  });

  it('sin la localidad no existe; al recibirla se ve y al quitarla deja de verse', async () => {
    const { cliente, darAcceso } = await usuarioCon(['ver', 'crear', 'anular'], { conLocalidad: false });
    await exigirInvisible(cliente, id);

    await darAcceso([escenario.localidadId]);
    expect((await cliente.get(acta(id))).estado).toBe(200);

    await darAcceso([]);
    await exigirInvisible(cliente, id);
  });

  it('el propietario de otra cuenta no llega a ella', async () => {
    const otra = await armarEscenarioDeSiembras(entorno, 'propietarioajeno');

    await exigirInvisible(otra.cuenta.propietario, id);
  });

  it('con otra empresa activa de la misma cuenta no llega a ella', async () => {
    const otra = await propietario.post('/api/empresas', { nombre: 'Otra empresa del acta' });
    expect(otra.estado, JSON.stringify(otra.cuerpo)).toBe(201);
    const activar = async (empresaId: unknown) => {
      const r = await propietario.put('/api/sesion/empresa-activa', { empresaId });
      expect(r.estado, JSON.stringify(r.cuerpo)).toBe(200);
    };

    await activar(otra.cuerpo.id);
    try {
      await exigirInvisible(propietario, id);
    } finally {
      await activar(escenario.cuenta.empresaId);
    }
  });
});

describe('quién adjunta y quién reemplaza', () => {
  it('solo registrar: sube la primera, no la segunda, no declara un acta y no usa la otra ruta', async () => {
    const { cliente } = await usuarioCon(['crear']);
    const id = await nuevaPerdida();
    const antes = await huellaDe(id);

    const declarando = await adjuntar(cliente, id, '?soporte=acta_notarial');

    expect(declarando.estado).toBe(403);
    expect(declarando.cuerpo.error.codigo).toBe('declaracion_pide_anular');
    expect(await huellaDe(id)).toEqual(antes);
    const primera = await adjuntar(cliente, id);
    expect(primera.estado, JSON.stringify(primera.cuerpo)).toBe(200);
    expect(primera.cuerpo.monto).toBeNull();
    const segunda = await adjuntar(cliente, id);
    expect([segunda.estado, segunda.cuerpo.error.codigo]).toEqual([409, 'acta_ya_adjunta']);
    expect((await subir(cliente, id)).estado).toBe(403);
  });

  it('solo anular: sube la primera y la reemplaza por su ruta, pero no usa la de registrar', async () => {
    const { cliente } = await usuarioCon(['anular']);
    const id = await nuevaPerdida();

    expect((await subir(cliente, id)).estado).toBe(200);
    expect((await subir(cliente, id)).estado).toBe(200);
    expect((await adjuntar(cliente, id)).estado).toBe(403);
    expect((await subir(propietario, id, '?soporte=ninguno')).estado).toBe(400);
  });

  it('solo ver: abre, pero no sube por ninguna ruta', async () => {
    const { cliente } = await usuarioCon(['ver']);
    const id = await nuevaPerdida();
    await subir(propietario, id);

    expect((await cliente.get(acta(id))).estado).toBe(200);
    expect((await adjuntar(cliente, id)).estado).toBe(403);
    expect((await subir(cliente, id)).estado).toBe(403);
  });

  it('de dos primeras subidas a la vez solo entra una', async () => {
    const { cliente } = await usuarioCon(['crear']);
    const id = await nuevaPerdida();

    const respuestas = await Promise.all([adjuntar(cliente, id), adjuntar(cliente, id)]);

    expect(respuestas.map(({ estado }) => estado).sort()).toEqual([200, 409]);
    expect(await huellaDe(id)).toMatchObject([{ auditorias: '1' }]);
  });
});

describe('el acta de una pérdida de un año anterior', () => {
  it('lo avisa al subirla y no reclasifica', async () => {
    const id = await nuevaPerdida();
    await comoPropietario("update cultivos.perdidas set fecha = '2025-12-31' where id = $1", [id]);

    const subida = await subir(propietario, id, '?soporte=acta_notarial');

    expect(subida.estado, JSON.stringify(subida.cuerpo)).toBe(200);
    expect(subida.cuerpo.avisos).toMatchObject([{ codigo: 'soporte_de_ejercicio_anterior' }]);
    const [evento] = await comoPropietario<{ datos: { fechaDeLaPerdida: string } }>(
      "select datos from core.registro_de_eventos where nombre = 'cultivos.perdida_reclasificada' and datos->>'perdidaId' = $1",
      [id],
    );
    expect(evento!.datos.fechaDeLaPerdida).toBe('2025-12-31');
  });
});
