/**
 * AF-3d: la lista «Descartadas» de la bandeja y «Devolver a la bandeja» con sus avisos. Con la base real; las pruebas
 * comparten la empresa y cada una mira lo que ella descartó.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { HOY, instalarDestinoFalso, primerDiaDelMes, RUTA_DOCUMENTOS } from './soporte/escenario-de-documentos.js';
import {
  asignacionNueva,
  capitalizar,
  lineaDeActivo,
  prepararBandeja,
  registrarDocumento,
  registrarNotaDeCredito,
  RUTA_BANDEJA,
  type EscenarioDeBandeja,
} from './soporte/escenario-de-bandeja-de-activos.js';

const DESCARTADAS = `${RUTA_BANDEJA}/descartadas`;
const entorno = usarEntornoApi();
let e: EscenarioDeBandeja;
let ajena: CuentaDePrueba;

beforeAll(async () => {
  instalarDestinoFalso();
  e = await prepararBandeja(entorno, 'afdescartadas');
  ajena = await darDeAltaCuenta(entorno, {
    nombre: 'Descartadas ajena',
    usuario: 'afdescartadasajena',
    modulos: ['terceros', 'libro-de-compras', 'activos-fijos'],
  });
});

afterAll(() => vi.restoreAllMocks());

interface Descartada {
  lineaId: string;
  descartadaPorNombre: string;
  descartadaEn: string;
}

const lista = async (consulta = '') => (await e.cuenta.propietario.get(`${DESCARTADAS}${consulta}`)).cuerpo;
const idsDeLista = async (consulta = '') => ((await lista(consulta)).lineas as Descartada[]).map((l) => l.lineaId);
const descartar = async (lineaId: string, motivo = 'Era gasto') => {
  const respuesta = await e.cuenta.propietario.post(`${RUTA_BANDEJA}/${lineaId}/descartar`, { motivo });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
};
const devolver = (lineaId: string) => e.cuenta.propietario.post(`${RUTA_BANDEJA}/${lineaId}/devolver`);

async function descartadaNueva(cambios: Record<string, unknown> = {}) {
  const documento = await registrarDocumento(e, cambios);
  await descartar(documento.lineaIds[0]!);
  return { documentoId: documento.documentoId, lineaId: documento.lineaIds[0]! };
}

describe('la lista de descartadas', () => {
  it('muestra la que otro usuario descartó otro día, con quién y cuándo, las más recientes primero', async () => {
    const otro = await crearUsuarioConPermisos(entorno, e.cuenta, {
      nombres: 'Berta',
      apellidos: 'Bodega',
      permisos: ['activos-fijos.bandeja.ver', 'activos-fijos.bandeja.descartar'],
    });
    const { lineaIds } = await registrarDocumento(e);
    const respuesta = await otro.post(`${RUTA_BANDEJA}/${lineaIds[0]}/descartar`, { motivo: 'Era un repuesto' });
    expect(respuesta.estado).toBe(200);
    await comoPropietario(
      `update activos_fijos.descartes_de_lineas set creado_en = '2026-01-05T15:00:00Z' where linea_de_documento_id = $1`,
      [lineaIds[0]],
    );
    const reciente = await descartadaNueva();

    const { lineas, total, pagina, porPagina } = await lista();

    expect(lineas.map((l: Descartada) => l.lineaId)).toEqual([reciente.lineaId, lineaIds[0]]);
    expect({ total, pagina, porPagina }).toEqual({ total: 2, pagina: 1, porPagina: 50 });
    expect(lineas[1]).toMatchObject({
      descartadaPorNombre: 'Berta Bodega',
      descartadaEn: '2026-01-05T15:00:00.000Z',
      motivo: 'Era un repuesto',
      proveedorNombre: 'Veterinaria El Quiroa',
      conceptoNombre: 'Vehículos y maquinaria',
      descripcion: 'Tractor John Deere',
      costo: '1000.00',
      fechaEmision: HOY,
      causa: null,
    });
  });

  it('filtra por fecha de la factura y por proveedor', async () => {
    const todas = await idsDeLista();

    expect(await idsDeLista(`?desde=${HOY}&hasta=${HOY}&proveedorId=${e.proveedorId}`)).toEqual(todas);
    expect(await idsDeLista('?hasta=2020-01-01')).toEqual([]);
    expect(await idsDeLista(`?proveedorId=${crypto.randomUUID()}`)).toEqual([]);
    const conFiltroSinNada = await e.cuenta.propietario.get(`${DESCARTADAS}?hasta=2020-01-01`);
    expect(conFiltroSinNada.cuerpo.proveedores).toEqual([{ id: e.proveedorId, nombre: 'Veterinaria El Quiroa' }]);
  });

  it('un documento anulado sale de la lista y su línea ya no se devuelve', async () => {
    const { documentoId, lineaId } = await descartadaNueva();
    const anulado = await e.cuenta.propietario.post(`${RUTA_DOCUMENTOS}/${documentoId}/anular`, {
      causa: 'error_de_captura',
      motivo: 'Mal',
    });
    expect(anulado.estado).toBe(200);

    expect(await idsDeLista()).not.toContain(lineaId);
    expect((await devolver(lineaId)).cuerpo.error.codigo).toBe('linea_no_capitalizable');
  });

  it('devuelta, sale de la lista y vuelve a la bandeja sin avisos', async () => {
    const { lineaId } = await descartadaNueva();

    const devuelta = await devolver(lineaId);

    expect(devuelta.cuerpo).toEqual({ lineaId, avisos: [] });
    expect(await idsDeLista()).not.toContain(lineaId);
    const bandeja = (await e.cuenta.propietario.get(RUTA_BANDEJA)).cuerpo;
    expect(bandeja.lineas.map((l: { lineaId: string }) => l.lineaId)).toContain(lineaId);
  });

  it('quien solo ve la bandeja la ve sin poder devolver, y sin ese permiso no la ve', async () => {
    const { lineaId } = await descartadaNueva();
    const soloVer = await crearUsuarioConPermisos(entorno, e.cuenta, {
      nombres: 'Solo',
      apellidos: 'Mira',
      permisos: ['activos-fijos.bandeja.ver'],
    });
    const sinNada = await crearUsuarioConPermisos(entorno, e.cuenta, {
      nombres: 'Sin',
      apellidos: 'Bandeja',
      permisos: ['activos-fijos.activos.ver'],
    });

    expect((await soloVer.get(DESCARTADAS)).estado).toBe(200);
    expect((await soloVer.post(`${RUTA_BANDEJA}/${lineaId}/devolver`)).estado).toBe(403);
    expect((await sinNada.get(DESCARTADAS)).estado).toBe(403);
  });

  it('otra cuenta no ve nada de esta', async () => {
    expect((await ajena.propietario.get(DESCARTADAS)).cuerpo).toMatchObject({ lineas: [], total: 0 });
  });

  it('va de 50 en 50', async () => {
    const lineas = Array.from({ length: 51 }, () => lineaDeActivo(e, '112.00'));
    const { lineaIds } = await registrarDocumento(e, { lineas });
    for (const lineaId of lineaIds) await descartar(lineaId);

    const primera = await lista();
    const segunda = await lista('?pagina=2');

    expect(primera.lineas).toHaveLength(50);
    expect(segunda.lineas).toHaveLength(primera.total - 50);
    const repetidas = new Set([...primera.lineas, ...segunda.lineas].map((l: Descartada) => l.lineaId));
    expect(repetidas.size).toBe(primera.total);
  });
});

describe('devolver una nota de crédito sin marca', () => {
  it('avisa desde cuándo se puede aplicar, y la bandeja dice lo mismo', async () => {
    const inicio = primerDiaDelMes(2);
    const puesta = await e.cuenta.propietario.put(`/api/empresas/${e.cuenta.empresaId}/carga-inicial`, {
      fechaDeInicio: inicio,
    });
    expect(puesta.estado, JSON.stringify(puesta.cuerpo)).toBe(200);
    const factura = await registrarDocumento(e);
    await capitalizar(e, [asignacionNueva(e, { lineaId: factura.lineaIds[0]!, monto: '1000.00' })]);
    const nota = await registrarNotaDeCredito(e, factura.documentoId, '560.00');
    await descartar(nota.lineaIds[0]!);

    const devuelta = await devolver(nota.lineaIds[0]!);

    const [anio, mes, dia] = inicio.split('-');
    expect(devuelta.cuerpo.avisos).toEqual([expect.stringContaining(`a un activo desde el ${dia}/${mes}/${anio}.`)]);
    const bandeja = (await e.cuenta.propietario.get(RUTA_BANDEJA)).cuerpo;
    const linea = bandeja.lineas.find((l: { lineaId: string }) => l.lineaId === nota.lineaIds[0]);
    expect(bandeja.fechaDeInicio).toBe(inicio);
    expect(linea).toMatchObject({ aplicableAActivoDesde: inicio, anteriorALaFechaDeInicio: true });
  });
});
