/**
 * Los soportes de los ajustes (INV-9): el acta o la denuncia de cada línea sube como documento con dueño
 * `inventarios.ajustes`, solo mientras el ajuste espera, se sirve con cabeceras seguras y es lo que exceptúa del IVA
 * al faltante (con el número del soporte).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { AJUSTES, aprobarAjuste, fijarVariable, registrarAjuste } from './soporte/escenario-de-ajustes.js';
import { entrada, prepararKardex, type EscenarioDeKardex } from './soporte/escenario-de-kardex.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { crearArchivoDeTexto, crearImagenPng } from './soporte/imagenes.js';

const entorno = usarEntornoApi();
let e: EscenarioDeKardex;
let ajena: EscenarioDeKardex;
let aprobador: ClienteApi;
let soloVe: ClienteApi;

const propietario = () => e.cuenta.propietario;
const codigo = (respuesta: { cuerpo: any }) => respuesta.cuerpo.error?.codigo;
const rutaDelSoporte = (ajusteId: string, lineaId: string) => `${AJUSTES}/${ajusteId}/lineas/${lineaId}/soporte`;

/** Un faltante por robo con el número de la denuncia; el archivo se sube después. */
async function faltanteConDenuncia() {
  const registrado = await registrarAjuste(propietario(), {
    bodegaId: e.bodegaId,
    fecha: '2026-03-05',
    lineas: [{ articuloId: e.articuloId, cantidad: '-1', causa: 'robo_o_hurto', soporteNumero: 'Denuncia MP-1' }],
  });
  return { ajusteId: registrado.cuerpo.id as string, lineaId: registrado.cuerpo.lineas[0].id as string };
}

const auditoriasDeAdjuntar = (ajusteId: string) =>
  comoPropietario<{ anterior: { habiaArchivo: boolean } }>(
    "select anterior from core.auditoria where recurso = 'inventarios.ajustes' and accion = 'adjuntar' and registro_id = $1 order by creado_en",
    [ajusteId],
  );

beforeAll(async () => {
  e = await prepararKardex(entorno, 'ajustessoporte');
  ajena = await prepararKardex(entorno, 'ajustessoporteajena');
  await entrada(propietario(), {
    bodegaId: e.bodegaId,
    fecha: '2026-03-01',
    renglones: [{ articuloId: e.articuloId, cantidad: '100', costoTotal: '200.00' }],
  });
  aprobador = await crearUsuarioConPermisos(entorno, e.cuenta, {
    nombres: 'Aprueba soportes',
    apellidos: 'Ajustes',
    permisos: ['inventarios.ajustes.ver', 'inventarios.ajustes.aprobar', 'inventarios.bodegas.ver-todas'],
  });
  soloVe = await crearUsuarioConPermisos(entorno, e.cuenta, {
    nombres: 'Solo ve soportes',
    apellidos: 'Ajustes',
    permisos: ['inventarios.ajustes.ver', 'inventarios.bodegas.ver-todas'],
  });
});

afterAll(async () => {
  expect(await cuadreDelKardex(e.cuenta.empresaId)).toEqual([]);
});

describe('con la aprobación apagada', () => {
  it('quien registró el faltante exceptuado lo aprueba él mismo al subir el soporte', async () => {
    await fijarVariable(entorno, e, { clave: 'inventarios.ajustes.requiere_aprobacion', valor: false });
    const { ajusteId, lineaId } = await faltanteConDenuncia();
    await fijarVariable(entorno, e, { clave: 'inventarios.ajustes.requiere_aprobacion', valor: false });
    await propietario().subirImagen('POST', rutaDelSoporte(ajusteId, lineaId), await crearImagenPng(80, 60));

    const aprobado = await aprobarAjuste(propietario(), ajusteId);
    await fijarVariable(entorno, e, { clave: 'inventarios.ajustes.requiere_aprobacion', valor: null });

    expect(aprobado.estado, JSON.stringify(aprobado.cuerpo)).toBe(200);
    expect(aprobado.cuerpo.estado).toBe('aprobado');
  });
});

describe('subir y abrir el soporte', () => {
  it('guarda el archivo de la línea, lo sirve con cabeceras seguras y no sale por /archivos', async () => {
    const { ajusteId, lineaId } = await faltanteConDenuncia();

    const subido = await propietario().subirImagen(
      'POST',
      rutaDelSoporte(ajusteId, lineaId),
      await crearImagenPng(80, 60),
    );

    expect(subido.estado, JSON.stringify(subido.cuerpo)).toBe(200);
    expect(subido.cuerpo.lineas[0]).toMatchObject({
      tieneArchivo: true,
      soporteNumero: 'Denuncia MP-1',
      conSoporte: true,
    });
    const abierto = await soloVe.get(rutaDelSoporte(ajusteId, lineaId));
    expect(abierto.estado).toBe(200);
    expect(abierto.cabeceras['content-disposition']).toBe('inline; filename="soporte-de-ajuste.webp"');
    expect(abierto.cabeceras['cache-control']).toBe('private, no-store');
    expect(abierto.cabeceras['x-content-type-options']).toBe('nosniff');
    const [archivo] = await comoPropietario<{ id: string }>(
      "select id from core.archivos where recurso_dueno = 'inventarios.ajustes' order by creado_en desc limit 1",
      [],
    );
    expect((await propietario().get(`/api/archivos/${archivo!.id}`)).estado).toBe(404);
  });

  it('con el número y el archivo, el faltante exceptuado no exige factura; con solo el número, sí', async () => {
    const completo = await faltanteConDenuncia();
    const incompleto = await faltanteConDenuncia();
    await propietario().subirImagen(
      'POST',
      rutaDelSoporte(completo.ajusteId, completo.lineaId),
      await crearImagenPng(),
    );

    const conSoporte = await aprobarAjuste(aprobador, completo.ajusteId);
    const sinSoporte = await aprobarAjuste(aprobador, incompleto.ajusteId);

    expect(conSoporte.cuerpo).toMatchObject({ estado: 'aprobado', requiereFactura: false });
    expect(sinSoporte.cuerpo).toMatchObject({ estado: 'aprobado', requiereFactura: true });
  });

  it('reemplazarlo borra el anterior y audita adjuntar con cómo estaba', async () => {
    const { ajusteId, lineaId } = await faltanteConDenuncia();
    await propietario().subirImagen('POST', rutaDelSoporte(ajusteId, lineaId), await crearImagenPng(50, 50));
    const antes = await comoPropietario<{ id: string }>(
      'select soporte_archivo_id as id from inventarios.lineas_de_ajuste where id = $1',
      [lineaId],
    );

    await propietario().subirImagen('POST', rutaDelSoporte(ajusteId, lineaId), await crearImagenPng(60, 40));

    const despues = await comoPropietario<{ id: string }>(
      'select soporte_archivo_id as id from inventarios.lineas_de_ajuste where id = $1',
      [lineaId],
    );
    const vivos = await comoPropietario<{ id: string }>('select id from core.archivos where id = $1', [antes[0]!.id]);
    expect(despues[0]!.id).not.toBe(antes[0]!.id);
    expect(vivos).toEqual([]);
    expect((await auditoriasDeAdjuntar(ajusteId)).map((a) => a.anterior.habiaArchivo)).toEqual([false, true]);
  });
});

describe('quién y cuándo', () => {
  it('un ajuste ya aprobado no admite otro archivo, pero su soporte se sigue abriendo', async () => {
    const { ajusteId, lineaId } = await faltanteConDenuncia();
    await propietario().subirImagen('POST', rutaDelSoporte(ajusteId, lineaId), await crearImagenPng());
    await aprobarAjuste(aprobador, ajusteId);

    const intento = await propietario().subirImagen('POST', rutaDelSoporte(ajusteId, lineaId), await crearImagenPng());

    expect(intento.estado).toBe(422);
    expect(codigo(intento)).toBe('ajuste_no_por_aprobar');
    expect((await propietario().get(rutaDelSoporte(ajusteId, lineaId))).estado).toBe(200);
  });

  it('sin archivo, con un archivo que no es un documento, o a otra línea, se rechaza', async () => {
    const { ajusteId, lineaId } = await faltanteConDenuncia();

    expect(
      (await propietario().subirImagen('POST', rutaDelSoporte(ajusteId, lineaId), crearArchivoDeTexto())).estado,
    ).toBe(400);
    expect(
      (await propietario().subirImagen('POST', rutaDelSoporte(ajusteId, crypto.randomUUID()), await crearImagenPng()))
        .estado,
    ).toBe(404);
    expect((await propietario().get(rutaDelSoporte(ajusteId, lineaId))).estado).toBe(404);
  });

  it('subir exige ajustes.crear, abrir exige ajustes.ver y otra cuenta no encuentra el ajuste', async () => {
    const { ajusteId, lineaId } = await faltanteConDenuncia();
    await propietario().subirImagen('POST', rutaDelSoporte(ajusteId, lineaId), await crearImagenPng());

    expect((await soloVe.subirImagen('POST', rutaDelSoporte(ajusteId, lineaId), await crearImagenPng())).estado).toBe(
      403,
    );
    expect((await ajena.cuenta.propietario.get(rutaDelSoporte(ajusteId, lineaId))).estado).toBe(404);
    expect(
      (await ajena.cuenta.propietario.subirImagen('POST', rutaDelSoporte(ajusteId, lineaId), await crearImagenPng()))
        .estado,
    ).toBe(404);
  });
});
