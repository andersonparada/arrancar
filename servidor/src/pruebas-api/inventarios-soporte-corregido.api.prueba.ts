/** Subir, corregir y dejar sin soporte un faltante ya aprobado (INV-SF G.2 a G.4), con la base real. */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  AJUSTES,
  anularAjuste,
  aprobarAjuste,
  prepararAjustes,
  registrarAjuste,
  type EscenarioDeAjustesApi,
} from './soporte/escenario-de-ajustes.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { crearImagenPng } from './soporte/imagenes.js';
import { relojDeLaAplicacionEn } from './soporte/reloj.js';

const entorno = usarEntornoApi();
// Sus datos tienen fechas de 2026.
relojDeLaAplicacionEn();
let a: EscenarioDeAjustesApi;

const codigo = (respuesta: { cuerpo: any }) => respuesta.cuerpo.error?.codigo;
const ok = (respuesta: { estado: number; cuerpo: unknown }, estado = 200) =>
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(estado);
const lineaDe = (ajusteId: string, lineaId: string) => `${AJUSTES}/${ajusteId}/lineas/${lineaId}`;

const subir = async (cliente: ClienteApi, ajusteId: string) =>
  cliente.subirImagen('POST', `${AJUSTES}/${ajusteId}/soportes`, await crearImagenPng());

/** Un faltante por robo de una unidad, aprobado con su número y su archivo. */
async function faltanteConSoporte() {
  const registrado = await registrarAjuste(a.e.cuenta.propietario, {
    bodegaId: a.e.bodegaId,
    fecha: '2026-03-05',
    lineas: [{ articuloId: a.e.articuloId, cantidad: '-1', causa: 'robo_o_hurto', soporteNumero: 'D-1' }],
  });
  const ajusteId = registrado.cuerpo.id as string;
  const lineaId = registrado.cuerpo.lineas[0].id as string;
  const ruta = `${lineaDe(ajusteId, lineaId)}/soporte`;
  ok(await a.e.cuenta.propietario.subirImagen('POST', ruta, await crearImagenPng()));
  ok(await aprobarAjuste(a.aprobador, ajusteId));
  return { ajusteId, lineaId };
}

const archivoDe = async (lineaId: string) =>
  (
    await comoPropietario<{ id: string | null }>(
      'select soporte_archivo_id as id from inventarios.lineas_de_ajuste where id = $1',
      [lineaId],
    )
  )[0]!.id;

const corregir = (cliente: ClienteApi, de: { ajusteId: string; lineaId: string }, cambios: object = {}) =>
  cliente.post(`${lineaDe(de.ajusteId, de.lineaId)}/corregir-soporte`, {
    motivo: 'El número estaba mal',
    soporteNumero: 'D-2',
    soporteFecha: '2026-03-04',
    soporteArchivoId: null,
    ...cambios,
  });

const dejarSin = (cliente: ClienteApi, de: { ajusteId: string; lineaId: string }, motivo = 'El acta no sirve') =>
  cliente.post(`${lineaDe(de.ajusteId, de.lineaId)}/dejar-sin-soporte`, { motivo });

beforeAll(async () => {
  a = await prepararAjustes(entorno, 'soportecorregido');
});

describe('corregir el soporte', () => {
  it('lo hace otra persona, con motivo, y el archivo anterior queda desligado y guardado', async () => {
    const faltante = await faltanteConSoporte();
    const anterior = await archivoDe(faltante.lineaId);
    const nuevo = await subir(a.aprobador, faltante.ajusteId);
    ok(nuevo, 201);

    const propio = await corregir(a.e.cuenta.propietario, faltante);
    const corregido = await corregir(a.aprobador, faltante, { soporteArchivoId: nuevo.cuerpo.archivoId });
    const otraVez = await corregir(a.aprobador, faltante);
    const reusado = await corregir(a.aprobador, faltante, { soporteArchivoId: anterior });

    expect(codigo(propio)).toBe('soporte_de_lo_propio');
    ok(corregido);
    expect(corregido.cuerpo.lineas[0]).toMatchObject({ soporteNumero: 'D-2', soporteFecha: '2026-03-04' });
    expect(codigo(otraVez)).toBe('soporte_sin_cambios');
    expect(codigo(reusado)).toBe('soporte_no_valido');
    const guardado = await comoPropietario('select 1 from core.archivos where id = $1', [anterior]);
    expect(guardado).toHaveLength(1);
    const [entrada] = await comoPropietario<{ anterior: any; motivo: string }>(
      `select anterior, motivo from core.auditoria where registro_id = $1 and accion = 'corregir' limit 1`,
      [faltante.ajusteId],
    );
    expect(entrada).toMatchObject({
      motivo: 'El número estaba mal',
      anterior: { operacion: 'corregir_soporte', archivoAnterior: { archivoId: anterior } },
    });
  });

  it('no sirve un archivo que subió otra persona', async () => {
    const faltante = await faltanteConSoporte();
    const ajeno = await subir(a.e.cuenta.propietario, faltante.ajusteId);
    ok(ajeno, 201);

    const respuesta = await corregir(a.aprobador, faltante, { soporteArchivoId: ajeno.cuerpo.archivoId });

    expect([respuesta.estado, codigo(respuesta)]).toEqual([400, 'soporte_no_valido']);
  });

  it('no se sube a un ajuste escrito a mano que espera ni a uno anulado', async () => {
    const registrado = await registrarAjuste(a.e.cuenta.propietario, {
      bodegaId: a.e.bodegaId,
      fecha: '2026-03-05',
      lineas: [{ articuloId: a.e.articuloId, cantidad: '-1' }],
    });
    const esperando = await subir(a.aprobador, registrado.cuerpo.id);
    const anulado = await faltanteConSoporte();
    ok(await anularAjuste(a.aprobador, anulado.ajusteId));

    expect(codigo(esperando)).toBe('ajuste_invalido');
    expect(codigo(await subir(a.aprobador, anulado.ajusteId))).toBe('soporte_no_corregible');
    expect(codigo(await dejarSin(a.aprobador, anulado))).toBe('soporte_no_corregible');
  });
});

describe('dejar sin soporte', () => {
  it('pide motivo, pone la marca y avisa del IVA; una sola vez', async () => {
    const faltante = await faltanteConSoporte();

    const sinMotivo = await dejarSin(a.aprobador, faltante, ' ');
    const retirado = await dejarSin(a.aprobador, faltante);

    expect(sinMotivo.estado).toBe(400);
    ok(retirado);
    expect(retirado.cuerpo).toMatchObject({ requiereFactura: true, facturasPendientes: 1, faltantesSinSoporte: 1 });
    expect(retirado.cuerpo.lineas[0]).toMatchObject({ conSoporte: false, tieneArchivo: false, soporteNumero: null });
    expect(retirado.cuerpo.avisos).toEqual([
      expect.stringContaining('«Pendiente» de factura'),
      expect.stringContaining('no tiene datos fiscales'),
    ]);
    expect(codigo(await dejarSin(a.aprobador, faltante))).toBe('soporte_no_corregible');
    const [documento] = await comoPropietario<{ requiere_factura: boolean }>(
      'select requiere_factura from inventarios.documentos where ajuste_id = $1',
      [faltante.ajusteId],
    );
    expect(documento!.requiere_factura).toBe(true);
  });

  it('sin permiso responde 403, y quien no ve la bodega, 404', async () => {
    const faltante = await faltanteConSoporte();
    const sinBodega = await crearUsuarioConPermisos(entorno, a.e.cuenta, {
      nombres: 'Sin bodega',
      apellidos: 'Corrige',
      permisos: ['inventarios.ajustes.ver', 'inventarios.ajustes.aprobar'],
    });

    expect((await dejarSin(a.sinCostos, faltante)).estado).toBe(403);
    expect((await corregir(a.sinCostos, faltante)).estado).toBe(403);
    expect((await subir(a.sinCostos, faltante.ajusteId)).estado).toBe(403);
    expect((await dejarSin(sinBodega, faltante)).estado).toBe(404);
    expect((await corregir(sinBodega, faltante)).estado).toBe(404);
  });

  it('dos a la vez: solo uno lo retira', async () => {
    const faltante = await faltanteConSoporte();

    const respuestas = await Promise.all([dejarSin(a.aprobador, faltante), dejarSin(a.aprobador, faltante)]);

    expect(respuestas.map((r) => r.estado).sort()).toEqual([200, 409]);
  });
});
