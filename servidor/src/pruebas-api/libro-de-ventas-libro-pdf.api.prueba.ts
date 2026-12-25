/**
 * El PDF del libro de ventas con folios (LV-5) por la API: borrador, emisión que gasta folios, copia, reemisión con
 * motivo, corrección del último folio con auditoría, folios seguidos con dos emisiones a la vez, foliación separada de
 * la de compras y el PDF auxiliar sin folios de los regímenes sin libro habilitado propio (VC-P25 c).
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { hayQpdf } from '../modulos/core/archivos/pruebas/soporte-de-qpdf.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { configurarEmpresa, consultar, HOY, primerDiaDelMes } from './soporte/escenario-de-documentos.js';
import {
  documentoDeVentaDePrueba,
  prepararEscenarioDeVentas,
  RUTA_DOCUMENTOS_DE_VENTA as RUTA_DOCUMENTOS,
  type EscenarioDeVentas,
} from './soporte/escenario-de-ventas.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
const RUTA = '/api/libro-de-ventas/libro';
const PERIODO = HOY.slice(0, 7);
let escenario: EscenarioDeVentas;
let propietario: ClienteApi;
let soloVer: ClienteApi;
let exportador: ClienteApi;
let emisor: ClienteApi;

const registrar = async (cambios: Record<string, unknown> = {}, donde = escenario) => {
  const respuesta = await donde.cuenta.propietario.post(RUTA_DOCUMENTOS, documentoDeVentaDePrueba(donde, cambios));
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
};
const usuario = (nombres: string, permisos: string[]) =>
  crearUsuarioConPermisos(entorno, escenario.cuenta, { nombres, apellidos: 'Pdf', permisos });
const ultimoFolioGuardado = async () =>
  Number(
    (
      await consultar<{ ultimo_folio: number }>(
        'select ultimo_folio from libro_de_ventas.foliacion_del_libro where empresa_id = $1',
        [escenario.cuenta.empresaId],
      )
    )[0]?.ultimo_folio ?? 0,
  );

beforeAll(async () => {
  escenario = await prepararEscenarioDeVentas(entorno, 'ventaspdf');
  propietario = escenario.cuenta.propietario;
  await registrar();
  await registrar({ fechaEmision: primerDiaDelMes(-1) });
  soloVer = await usuario('Solo ver', ['libro-de-ventas.libro.ver']);
  exportador = await usuario('Exportador', ['libro-de-ventas.libro.exportar']);
  emisor = await usuario('Emisor', ['libro-de-ventas.libro.ver', 'libro-de-ventas.libro.emitir']);
});

afterAll(() => vi.restoreAllMocks());

describe('PDF del libro con folios', () => {
  it('emitir exige libro.emitir y el borrador, libro.ver', async () => {
    expect((await soloVer.post(`${RUTA}/${PERIODO}/emitir`, {})).estado).toBe(403);
    expect((await exportador.get(`${RUTA}/${PERIODO}/pdf`)).estado).toBe(403);
  });

  it.skipIf(!hayQpdf)('la primera emisión gasta los folios de sus hojas y guarda el PDF', async () => {
    const respuesta = await emisor.post(`${RUTA}/${PERIODO}/emitir`, {});

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(respuesta.cuerpo).toMatchObject({
      folioDesde: 1,
      folioHasta: 2,
      paginas: 2,
      regimenIva: 'general',
      tipoDeLibro: 'general',
      sustituida: false,
    });
    expect(await ultimoFolioGuardado()).toBe(2);
    const guardados = await consultar<{ paginas: number }>(
      "select paginas from core.archivos where recurso_dueno = 'libro-de-ventas.emisiones-del-libro' and empresa_id = $1",
      [escenario.cuenta.empresaId],
    );
    expect(guardados).toEqual([{ paginas: 2 }]);
  });

  it.skipIf(!hayQpdf)('la foliación es propia: no toca la del libro de compras', async () => {
    const compras = await consultar('select 1 from libro_de_compras.foliacion_del_libro where empresa_id = $1', [
      escenario.cuenta.empresaId,
    ]);

    expect(compras).toEqual([]);
  });

  it.skipIf(!hayQpdf)('la copia es el mismo PDF y no gasta folios', async () => {
    const emisiones = (await soloVer.get(`${RUTA}/emisiones?periodo=${PERIODO}`)).cuerpo;
    const url = `${RUTA}/emisiones/${emisiones.emisiones[0].id}/pdf`;

    const [uno, dos] = [await soloVer.get(url), await soloVer.get(url)];

    expect(uno.estado).toBe(200);
    expect(uno.cabeceras['content-type']).toBe('application/pdf');
    expect((uno.cuerpo as Buffer).subarray(0, 5).toString()).toBe('%PDF-');
    expect(Buffer.compare(uno.cuerpo as Buffer, dos.cuerpo as Buffer)).toBe(0);
    expect(await ultimoFolioGuardado()).toBe(2);
  });

  it.skipIf(!hayQpdf)('emitir de nuevo sin cambios responde 409 y ofrece la copia', async () => {
    const respuesta = await emisor.post(`${RUTA}/${PERIODO}/emitir`, { motivo: 'Otra vez' });

    expect(respuesta.estado).toBe(409);
    expect(respuesta.cuerpo.error.codigo).toBe('emision_sin_cambios');
    expect(await ultimoFolioGuardado()).toBe(2);
  });

  it.skipIf(!hayQpdf)('el borrador no guarda nada ni gasta folios', async () => {
    const respuesta = await soloVer.get(`${RUTA}/${PERIODO}/pdf`);

    expect(respuesta.estado).toBe(200);
    expect((respuesta.cuerpo as Buffer).subarray(0, 5).toString()).toBe('%PDF-');
    expect(await ultimoFolioGuardado()).toBe(2);
    expect((await soloVer.get(`${RUTA}/emisiones`)).cuerpo.emisiones).toHaveLength(1);
  });

  it.skipIf(!hayQpdf)('con datos nuevos exige el motivo y sigue la numeración', async () => {
    await registrar();

    const sinMotivo = await emisor.post(`${RUTA}/${PERIODO}/emitir`, {});
    const conMotivo = await emisor.post(`${RUTA}/${PERIODO}/emitir`, { motivo: 'Faltaba una factura' });

    expect(sinMotivo.estado).toBe(400);
    expect(sinMotivo.cuerpo.error.codigo).toBe('motivo_de_emision_obligatorio');
    expect(conMotivo.estado).toBe(201);
    expect(conMotivo.cuerpo).toMatchObject({ folioDesde: 3, folioHasta: 4, motivo: 'Faltaba una factura' });
    const lista = (await soloVer.get(`${RUTA}/emisiones`)).cuerpo;
    expect(lista.ultimoFolio).toBe(4);
    expect(lista.emisiones.map((e: { sustituida: boolean }) => e.sustituida)).toEqual([false, true]);
  });
});

describe('corregir el último folio', () => {
  it.skipIf(!hayQpdf)('no baja de lo ya emitido (422) y exige libro.emitir', async () => {
    const cuerpo = { ultimoFolio: 3, motivo: 'Prueba' };

    expect((await soloVer.put(`${RUTA}/foliacion`, cuerpo)).estado).toBe(403);
    const respuesta = await emisor.put(`${RUTA}/foliacion`, cuerpo);
    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('folio_menor_que_lo_emitido');
  });

  it.skipIf(!hayQpdf)('sube el último folio, deja la auditoría y la siguiente emisión sigue desde ahí', async () => {
    const respuesta = await emisor.put(`${RUTA}/foliacion`, { ultimoFolio: 50, motivo: 'Venía de hojas usadas' });

    expect(respuesta.cuerpo).toEqual({ ultimoFolio: 50 });
    const auditoria = await consultar<{ anterior: { ultimoFolio: number }; motivo: string }>(
      "select anterior, motivo from core.auditoria where recurso = 'libro-de-ventas.foliacion-del-libro' and empresa_id = $1",
      [escenario.cuenta.empresaId],
    );
    expect(auditoria).toEqual([{ anterior: { ultimoFolio: 4 }, motivo: 'Venía de hojas usadas' }]);
    await registrar();
    const siguiente = await propietario.post(`${RUTA}/${PERIODO}/emitir`, { motivo: 'Otra factura' });
    expect(siguiente.cuerpo).toMatchObject({ folioDesde: 51, folioHasta: 52 });
  });

  it.skipIf(!hayQpdf)('dos emisiones a la vez de períodos distintos usan folios seguidos, sin repetir', async () => {
    const otro = await usuario('Otro emisor', ['libro-de-ventas.libro.emitir']);
    await registrar({ fechaEmision: primerDiaDelMes(-2) });

    const [uno, dos] = await Promise.all([
      emisor.post(`${RUTA}/${primerDiaDelMes(-1).slice(0, 7)}/emitir`, {}),
      otro.post(`${RUTA}/${primerDiaDelMes(-2).slice(0, 7)}/emitir`, {}),
    ]);

    expect([uno.estado, dos.estado]).toEqual([201, 201]);
    const [primera, segunda] = [uno.cuerpo, dos.cuerpo].sort((a, b) => a.folioDesde - b.folioDesde);
    expect(primera.folioDesde).toBe(53);
    expect(segunda.folioDesde).toBe(primera.folioHasta + 1);
    expect(await ultimoFolioGuardado()).toBe(segunda.folioHasta);
  });
});

describe('régimen sin libro habilitado propio (VC-P25 c)', () => {
  const foliosDe = async (donde: EscenarioDeVentas) =>
    consultar<{ ultimo_folio: number }>(
      'select ultimo_folio from libro_de_ventas.foliacion_del_libro where empresa_id = $1',
      [donde.cuenta.empresaId],
    );

  it('primario y pecuario: el libro dice auxiliar, no se emite y el PDF sale sin folios', async () => {
    const primario = await prepararEscenarioDeVentas(entorno, 'ventaspdfprimario');
    await configurarEmpresa(primario.cuenta, { regimenIva: 'primario_pecuario', agenteDeRetencionIva: 'ninguno' });
    await registrar({ tipo: 'factura_primario_pecuario', serie: 'P', numero: '1' }, primario);
    const { propietario: dueno } = primario.cuenta;

    const vista = await dueno.get(`${RUTA}/${PERIODO}`);
    const emision = await dueno.post(`${RUTA}/${PERIODO}/emitir`, {});
    const pdf = await dueno.get(`${RUTA}/${PERIODO}/pdf`);

    expect(vista.cuerpo).toMatchObject({
      regimenIva: 'primario_pecuario',
      tipoDeLibro: 'primario_pecuario',
      titulo: 'Auxiliar: el libro legal es el electrónico de la SAT',
      auxiliar: true,
      nota: null,
    });
    expect(vista.cuerpo.resumen.totales.ventasLocales).toBe('1120.00');
    expect(emision.estado).toBe(422);
    expect(emision.cuerpo.error.codigo).toBe('libro_auxiliar_sin_folios');
    expect(pdf.estado).toBe(200);
    expect(pdf.cabeceras['content-disposition']).toContain('auxiliar');
    expect(await foliosDe(primario)).toEqual([]);
  });

  it('pequeño contribuyente: auxiliar con la nota del libro único, sin gastar folios', async () => {
    const pequeno = await prepararEscenarioDeVentas(entorno, 'ventaspdfpequeno');
    await configurarEmpresa(pequeno.cuenta, { regimenIva: 'pequeno_contribuyente', agenteDeRetencionIva: 'ninguno' });
    await registrar({ tipoConfirmado: true }, pequeno);
    const { propietario: dueno } = pequeno.cuenta;

    const vista = await dueno.get(`${RUTA}/${PERIODO}`);
    const emision = await dueno.post(`${RUTA}/${PERIODO}/emitir`, {});

    expect(vista.cuerpo).toMatchObject({
      regimenIva: 'pequeno_contribuyente',
      auxiliar: true,
      nota: 'Su libro habilitado es uno solo de compras y ventas.',
    });
    expect(emision.estado).toBe(422);
    expect((await dueno.get(`${RUTA}/${PERIODO}/pdf`)).estado).toBe(200);
    expect(await foliosDe(pequeno)).toEqual([]);
  });

  it('el régimen general sigue con su foliación: no es auxiliar', async () => {
    const vista = await propietario.get(`${RUTA}/${PERIODO}`);

    expect(vista.cuerpo).toMatchObject({ auxiliar: false, nota: null });
  });
});
