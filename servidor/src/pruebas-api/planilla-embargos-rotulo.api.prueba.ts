/**
 * El rótulo del embargo (P-14 d, `docs/modulos/diseno-planilla.md` §31.3): quien ve montos pero no tiene
 * `planilla.embargos.ver` no ve «alimentos» en ninguna salida: el recibo, el reporte, su Excel ni el PDF.
 */
import ExcelJS from 'exceljs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { RUTA_DE_PLANILLAS, prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import {
  PERMISOS_BASE_DE_DESCUENTOS,
  crearDescuento,
  embargoDe,
  planillaConDias,
} from './planilla-descuentos.soporte.js';

const entorno = usarEntornoApi();
const FUENTE = 'Acuerdo de rótulo de embargos';
const REPORTES = '/api/planilla/reportes/planilla-del-periodo';
const PERMISOS_DE_IMPRESION = [
  ...PERMISOS_BASE_DE_DESCUENTOS,
  'planilla.montos.ver',
  'planilla.reportes.ver',
  'planilla.reportes.exportar',
];
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let sinEmbargos: ClienteApi;
let conEmbargos: ClienteApi;
let planillaId: string;
let conceptoDeAlimentos: string;

beforeAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = $1`, [FUENTE]);
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: FUENTE,
  });
  if (cifra.estado !== 201) throw new Error(`Cifra: ${cifra.estado} ${JSON.stringify(cifra.cuerpo)}`);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Rótulo de embargos',
    usuario: 'propietariorotuloembargos',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta, { jornalDelPuesto: '300' });
  sinEmbargos = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Sin embargos',
    apellidos: 'Rótulo',
    permisos: PERMISOS_DE_IMPRESION,
  });
  conEmbargos = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Con embargos',
    apellidos: 'Rótulo',
    permisos: [...PERMISOS_DE_IMPRESION, 'planilla.embargos.ver'],
  });
  await crearDescuento(cuenta.propietario, embargoDe(escenario, { clase: 'embargo_alimentos', cuota: '50.00' }));
  await crearDescuento(cuenta.propietario, embargoDe(escenario, { cuota: '20.00' }));
  planillaId = await planillaConDias(cuenta, { escenario, semana: 0 });
  const calculo = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});
  if (calculo.estado !== 200) throw new Error(JSON.stringify(calculo.cuerpo));
  const recibos = (await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${planillaId}/recibos`)).cuerpo as Array<{
    lineas: Array<{ codigo: string; conceptoId: string }>;
  }>;
  conceptoDeAlimentos = recibos[0]!.lineas.find((linea) => linea.codigo === 'EMB_ALIMENTOS')!.conceptoId;
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = $1`, [FUENTE]);
});

async function textoDelExcel(cliente: ClienteApi): Promise<string> {
  const respuesta = await cliente.get(`${REPORTES}/${planillaId}/exportar`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  const libro = new ExcelJS.Workbook();
  await libro.xlsx.load(respuesta.cuerpo as unknown as ExcelJS.Buffer);
  const celdas: string[] = [];
  libro.eachSheet((hoja) => hoja.eachRow((fila) => fila.eachCell((celda) => celdas.push(String(celda.value)))));
  return celdas.join('|');
}

describe('sin planilla.embargos.ver, en todas las salidas', () => {
  it('el reporte no dice «alimentos» ni lleva el concepto, y junta los embargos en una columna', async () => {
    const respuesta = await sinEmbargos.get(`${REPORTES}/${planillaId}`);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    const texto = JSON.stringify(respuesta.cuerpo);
    expect(texto).not.toMatch(/alimentos/i);
    expect(texto).not.toContain(conceptoDeAlimentos);
    const columnas = respuesta.cuerpo.columnas as Array<{ nombre: string }>;
    expect(columnas.filter((c) => c.nombre === 'Embargos judiciales')).toHaveLength(1);
    expect(respuesta.cuerpo.filas[0].montos['']).toBe('70.00');
  });

  it('el Excel del reporte tampoco', async () => {
    const texto = await textoDelExcel(sinEmbargos);

    expect(texto).not.toMatch(/alimentos/i);
    expect(texto).toContain('Embargos judiciales');
  });

  it('el PDF de recibos se genera sin el detalle del embargo (el texto lo cubre rotulo-de-embargos.prueba.ts)', async () => {
    const respuesta = await sinEmbargos.get(`${RUTA_DE_PLANILLAS}/${planillaId}/recibos.pdf`);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect((respuesta.cuerpo as Buffer).subarray(0, 4).toString()).toBe('%PDF');
  });

  it('con planilla.embargos.ver el reporte y su Excel muestran cada embargo', async () => {
    const reporte = await conEmbargos.get(`${REPORTES}/${planillaId}`);
    const texto = await textoDelExcel(conEmbargos);

    expect(JSON.stringify(reporte.cuerpo)).toContain('Embargo por alimentos');
    expect(texto).toContain('Embargo por alimentos');
  });
});

const AVISOS_QUE_DIRIAN_LA_CLASE = [
  'indemnizacion_no_embargable',
  'embargo_sin_minimo_conocido',
  'jornada_supuesta_en_el_piso',
];

describe('los avisos del recibo que dirían la clase del embargo', () => {
  beforeAll(async () => {
    const avisos = AVISOS_QUE_DIRIAN_LA_CLASE.map((codigo) => ({ codigo, detalle: 'orden-secreta' }));
    await comoPropietario('update planilla.recibos set avisos = $2::jsonb where planilla_id = $1', [
      planillaId,
      JSON.stringify(avisos),
    ]);
  });

  const recibosComo = (cliente: ClienteApi) => cliente.get(`${RUTA_DE_PLANILLAS}/${planillaId}/recibos`);

  it('sin el permiso sale un solo aviso neutro en la API, y el reporte y su Excel no dicen nada de ellos', async () => {
    const recibos = await recibosComo(sinEmbargos);
    const reporte = await sinEmbargos.get(`${REPORTES}/${planillaId}`);
    const salidas = [JSON.stringify(recibos.cuerpo), JSON.stringify(reporte.cuerpo), await textoDelExcel(sinEmbargos)];

    expect(recibos.cuerpo[0].avisos).toEqual([{ codigo: 'embargo_por_revisar', detalle: null }]);
    for (const salida of salidas) {
      expect(salida).not.toMatch(/alimentos|común|indemnizacion_no|sin_minimo|jornada_supuesta|orden-secreta/i);
    }
  });

  it('con el permiso salen completos', async () => {
    const recibos = await recibosComo(conEmbargos);

    expect(recibos.cuerpo[0].avisos.map((a: { codigo: string }) => a.codigo)).toEqual(AVISOS_QUE_DIRIAN_LA_CLASE);
  });
});
