/**
 * El PDF del libro de compras del pequeño contribuyente (VC-P25 c): su libro habilitado es uno solo de compras y
 * ventas, así que el de Arrancar es un auxiliar sin folios: no se emite y no gasta la foliación.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  configurarEmpresa,
  consultar,
  documentoDePrueba,
  HOY,
  instalarDestinoFalso,
  prepararEscenario,
  RUTA_DOCUMENTOS,
  type EscenarioDeDocumentos,
} from './soporte/escenario-de-documentos.js';

const entorno = usarEntornoApi();
const RUTA = '/api/libro-de-compras/libro';
const PERIODO = HOY.slice(0, 7);
let pequeno: EscenarioDeDocumentos;
let general: EscenarioDeDocumentos;

const registrar = async (donde: EscenarioDeDocumentos) => {
  const respuesta = await donde.cuenta.propietario.post(RUTA_DOCUMENTOS, documentoDePrueba(donde, {}));
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
};

beforeAll(async () => {
  instalarDestinoFalso();
  pequeno = await prepararEscenario(entorno, 'comprasauxiliar');
  await configurarEmpresa(pequeno.cuenta, { regimenIva: 'pequeno_contribuyente', agenteDeRetencionIva: 'ninguno' });
  await registrar(pequeno);
  general = await prepararEscenario(entorno, 'comprasgeneral');
  await registrar(general);
});

afterAll(() => vi.restoreAllMocks());

describe('libro de compras auxiliar del pequeño contribuyente', () => {
  it('no se emite con folios y su PDF sale sin gastar la foliación', async () => {
    const { propietario } = pequeno.cuenta;

    const emision = await propietario.post(`${RUTA}/emisiones`, { periodo: PERIODO });
    const pdf = await propietario.get(`${RUTA}/pdf?periodo=${PERIODO}`);

    expect(emision.estado).toBe(422);
    expect(emision.cuerpo.error.codigo).toBe('libro_auxiliar_sin_folios');
    expect(pdf.estado).toBe(200);
    expect(pdf.cabeceras['content-disposition']).toContain('-auxiliar.pdf');
    expect((pdf.cuerpo as Buffer).subarray(0, 5).toString()).toBe('%PDF-');
    const folios = await consultar<{ ultimo_folio: number }>(
      'select ultimo_folio from libro_de_compras.foliacion_del_libro where empresa_id = $1',
      [pequeno.cuenta.empresaId],
    );
    expect(folios).toEqual([]);
  });

  it('el libro informa que es auxiliar y su nota para que la pantalla no ofrezca emitir', async () => {
    const libro = await pequeno.cuenta.propietario.get(`${RUTA}?periodo=${PERIODO}`);

    expect(libro.estado).toBe(200);
    expect(libro.cuerpo.auxiliar).toBe(true);
    expect(libro.cuerpo.nota).toBe('Su libro habilitado es uno solo de compras y ventas.');
  });

  it('el régimen general sigue con su foliación: el borrador no se ve afectado', async () => {
    const pdf = await general.cuenta.propietario.get(`${RUTA}/pdf?periodo=${PERIODO}`);

    expect(pdf.estado).toBe(200);
    expect(pdf.cabeceras['content-disposition']).toContain('-borrador.pdf');
    const libro = await general.cuenta.propietario.get(`${RUTA}?periodo=${PERIODO}`);
    expect(libro.cuerpo.auxiliar).toBe(false);
    expect(libro.cuerpo.nota).toBeNull();
  });
});
