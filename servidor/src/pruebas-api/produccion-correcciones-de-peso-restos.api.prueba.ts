/** Restos de PRO-PESO: el uso por número de lote, el kardex que nombra el lote y el permiso de llevarse el reporte. */
import ExcelJS from 'exceljs';
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  aprobarCorreccion,
  correccionPedida,
  cortadorDe,
  pedirCorreccion,
  sacarAGasto,
} from './soporte/escenario-de-correcciones-de-peso.js';
import { ORDENES, anotar, anular, lote as loteDeUno, usuarioConBodegas } from './soporte/escenario-de-lotes.js';
import { CANAL, comprarBase, loteDeVarios, prepararDespiece } from './soporte/escenario-de-lotes-de-varios.js';
import { prepararMermelada, type Mermelada } from './soporte/escenario-de-mermelada.js';
import { prepararProduccion, type EscenarioDeProduccion } from './soporte/escenario-de-produccion.js';

const entorno = usarEntornoApi();

let e: EscenarioDeProduccion;
let cortador: ClienteApi;

const dueno = () => e.cuenta.propietario;

const posibilidad = async (ordenId: string) =>
  (await cortador.get(`${ORDENES}/${ordenId}/correcciones/posibilidad`)).cuerpo;

async function loteConNumero(m: Mermelada) {
  const orden = (await anotar(cortador, loteDeUno(e, m))).orden as { id: string; numero: number };
  const [fila] = await comoPropietario<{ id: string }>(
    `select l.id from inventarios.lotes l
       join inventarios.movimientos mo on mo.lote_id = l.id
       join produccion.productos_de_orden p on p.movimiento_id = mo.id
      where p.orden_id = $1`,
    [orden.id],
  );
  return { orden, loteId: fila!.id };
}

beforeAll(async () => {
  e = await prepararProduccion(entorno, 'pesorestos');
  cortador = await cortadorDe(entorno, e);
}, 120_000);

describe('cuándo un lote se da por usado', () => {
  it('lo vendido de otro número no cuenta: «anúlelo», y se puede anular', async () => {
    const m = await prepararMermelada(e);
    const primero = await loteConNumero(m);
    const segundo = await loteConNumero(m);
    await sacarAGasto(e, { articuloId: m.producto, cantidad: '10', loteId: primero.loteId });

    expect(await posibilidad(primero.orden.id)).toEqual({ impedimento: null, nota: null });
    expect((await posibilidad(segundo.orden.id)).impedimento).toContain('anúlelo y anótelo de nuevo');
    const pedida = await pedirCorreccion(cortador, segundo.orden.id, { [m.producto]: '90' });
    expect(pedida.cuerpo.error.codigo).toBe('lote_no_se_puede_corregir');
    const anulado = await anular(dueno(), segundo.orden.id);
    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
  });

  it('sin número de lote no se puede saber: se toma como usado y se dice', async () => {
    const salen = [{ nombre: 'lomos', precio: '45' }];
    const d = await prepararDespiece(e, { salen, tanda: '480', normal: null });
    await comprarBase(e, d, { cantidad: '960', costoTotal: '17280.00' });
    await anotar(cortador, loteDeVarios(e, d, { salieron: { lomos: '45' } }));
    const orden = (await anotar(cortador, loteDeVarios(e, d, { salieron: { lomos: '45' } }))).orden;
    expect((await posibilidad(orden.id)).impedimento).toContain('anúlelo');

    await sacarAGasto(e, { articuloId: d.ids.lomos!, cantidad: '5' });

    const vista = await posibilidad(orden.id);
    expect(vista.impedimento).toBeNull();
    expect(vista.nota).toContain('no lleva número de lote');
    expect((await pedirCorreccion(cortador, orden.id, { [d.ids.lomos!]: '40' })).estado).toBe(201);
  });
});

describe('el reporte y el kardex', () => {
  const REPORTE = '/api/inventarios/reportes/ajustes-y-faltantes';
  const PERIODO = 'desde=2026-01-01&hasta=2099-12-31';
  let lomos: string;
  let numero: number;

  async function textosDelExcel(quien: ClienteApi, ruta: string): Promise<string> {
    const respuesta = await quien.get(ruta);
    expect(respuesta.estado).toBe(200);
    const libro = new ExcelJS.Workbook();
    await libro.xlsx.load(respuesta.cuerpo as unknown as ExcelJS.Buffer);
    return libro.worksheets[0]!.getSheetValues().flat().map(String).join('|');
  }

  beforeAll(async () => {
    const d = await prepararDespiece(e, { salen: CANAL, normal: null });
    await comprarBase(e, d);
    const orden = (await anotar(cortador, loteDeVarios(e, d))).orden;
    await sacarAGasto(e, { articuloId: d.ids.lomos!, cantidad: '5' });
    await aprobarCorreccion(dueno(), await correccionPedida(cortador, orden.id, { [d.ids.lomos!]: '40' }));
    lomos = d.ids.lomos!;
    numero = orden.numero;
  });

  it('el kardex nombra el número del lote, en pantalla y en Excel', async () => {
    const { renglones } = (await dueno().get(`/api/inventarios/articulos/${lomos}/kardex`)).cuerpo;
    const nombre = `Corrección de peso del lote n.º ${numero}`;

    expect(renglones.map((r: { nombreDelDocumento: string | null }) => r.nombreDelDocumento)).toContain(nombre);
    const excel = await textosDelExcel(dueno(), `/api/inventarios/reportes/kardex/exportar?articuloId=${lomos}`);
    expect(excel).toContain(nombre);
  });

  it('llevarse las correcciones a Excel pide su propio permiso; verlas en pantalla no', async () => {
    const base = ['inventarios.reportes.ver', 'inventarios.reportes.exportar', 'produccion.correcciones-de-peso.ver'];
    const quien = (nombres: string, permisos: string[]) =>
      usuarioConBodegas(entorno, e, { nombres, permisos, bodegaIds: [e.bodegaId] });
    const soloVe = await quien('Rosa', base);
    const seLlevan = await quien('Luis', [...base, 'produccion.correcciones-de-peso.exportar']);

    const enPantalla = (await soloVe.get(`${REPORTE}?${PERIODO}`)).cuerpo;
    expect(enPantalla.filas.map((f: { grupo: string }) => f.grupo)).toContain('Correcciones de peso');
    expect(await textosDelExcel(soloVe, `${REPORTE}/exportar?${PERIODO}`)).not.toContain('Correcciones de peso');
    expect(await textosDelExcel(seLlevan, `${REPORTE}/exportar?${PERIODO}`)).toContain('Correcciones de peso');
  });
});
