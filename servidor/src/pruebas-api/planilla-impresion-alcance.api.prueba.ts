/**
 * Alcance y aislamiento de los recibos en PDF y del reporte de la planilla (PL-7): quien solo ve una localidad o unos
 * grupos no se lleva los recibos de los demás, y una planilla de otra empresa no existe para quien la pide.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  RUTA_DE_PLANILLAS,
  crearPlanillaDeLaSemana,
  novedadDeDias,
  prepararPlanilla,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';

const entorno = usarEntornoApi();
const FUENTE = 'Acuerdo de prueba de alcance de impresión';
const RUTA_DE_REPORTES = '/api/planilla/reportes/planilla-del-periodo';
const PERMISOS_DE_IMPRESION = [
  'planilla.planillas.ver',
  'planilla.montos.ver',
  'planilla.reportes.ver',
  'planilla.reportes.exportar',
];

let cuenta: CuentaDePrueba;
let ajena: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let planillaId: string;
let planillaAjenaId: string;

beforeAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = $1`, [FUENTE]);
  const alta = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: FUENTE,
  });
  if (alta.estado !== 201) throw new Error(`Cifra: ${alta.estado} ${JSON.stringify(alta.cuerpo)}`);
  const modulos = ['terceros', 'planilla'];
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Alcance impresión',
    usuario: 'propietarioalcanceimpresion',
    modulos,
  });
  ajena = await darDeAltaCuenta(entorno, { nombre: 'Ajena impresión', usuario: 'propietarioajenaimpresion', modulos });
  escenario = await prepararPlanilla(cuenta);
  planillaId = await planillaCalculada(cuenta, escenario);
  planillaAjenaId = await planillaCalculada(ajena, await prepararPlanilla(ajena));
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = $1`, [FUENTE]);
});

async function planillaCalculada(propia: CuentaDePrueba, datos: EscenarioDePlanilla): Promise<string> {
  const planilla = await crearPlanillaDeLaSemana(propia, datos, 0);
  const novedades = ['2026-03-02', '2026-03-03', '2026-03-04'].map((dia) => novedadDeDias(datos, dia));
  await propia.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/novedades`, { novedades });
  const calculo = await propia.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/calcular`, {});
  if (calculo.estado !== 200) throw new Error(`Cálculo: ${calculo.estado} ${JSON.stringify(calculo.cuerpo)}`);
  return planilla.id;
}

async function usuarioLimitado(permisos: string[], nombres: string): Promise<{ cliente: ClienteApi; id: string }> {
  const cliente = await crearUsuarioConPermisos(entorno, cuenta, { nombres, apellidos: 'De alcance', permisos });
  return { cliente, id: (await cliente.get('/api/sesion')).cuerpo.usuario.id as string };
}

const filasDelReporte = async (cliente: ClienteApi): Promise<number | null> => {
  const respuesta = await cliente.get(`${RUTA_DE_REPORTES}/${planillaId}`);
  return respuesta.estado === 200 ? (respuesta.cuerpo.filas as unknown[]).length : null;
};

describe('alcance de los recibos impresos', () => {
  it('quien solo ve una localidad sin recibos no se lleva el PDF, el reporte ni el Excel', async () => {
    const { cliente, id } = await usuarioLimitado(
      [...PERMISOS_DE_IMPRESION, 'planilla.grupos-de-pago.ver-todos', 'empresas.localidades.ver'],
      'Localidad',
    );
    await cuenta.propietario.put(`/api/empresas/localidades/accesos/${id}`, { localidadIds: [] });

    const pdf = await cliente.get(`${RUTA_DE_PLANILLAS}/${planillaId}/recibos.pdf`);
    const excel = await cliente.get(`${RUTA_DE_REPORTES}/${planillaId}/exportar`);

    expect(pdf.estado).not.toBe(200);
    expect(await filasDelReporte(cliente)).not.toBe(1);
    expect(String((excel.cuerpo as Buffer | undefined)?.subarray?.(0, 2) ?? '')).not.toBe('PK');
  });

  it('quien solo ve unos grupos sin el de la planilla no la encuentra', async () => {
    const { cliente } = await usuarioLimitado(
      [...PERMISOS_DE_IMPRESION, 'planilla.grupos-de-pago.ver', 'empresas.localidades.ver-todas'],
      'Grupos',
    );

    const pdf = await cliente.get(`${RUTA_DE_PLANILLAS}/${planillaId}/recibos.pdf`);

    expect(pdf.estado).not.toBe(200);
    expect(await filasDelReporte(cliente)).not.toBe(1);
  });

  it('con alcance a todo, el mismo usuario sí recibe sus recibos', async () => {
    const { cliente } = await usuarioLimitado(
      [...PERMISOS_DE_IMPRESION, 'planilla.grupos-de-pago.ver-todos', 'empresas.localidades.ver-todas'],
      'Todo',
    );

    expect((await cliente.get(`${RUTA_DE_PLANILLAS}/${planillaId}/recibos.pdf`)).estado).toBe(200);
    expect(await filasDelReporte(cliente)).toBe(1);
  });
});

describe('planilla de otra empresa', () => {
  it('el PDF, el reporte y el Excel responden 404', async () => {
    const pdf = await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${planillaAjenaId}/recibos.pdf`);
    const reporte = await cuenta.propietario.get(`${RUTA_DE_REPORTES}/${planillaAjenaId}`);
    const excel = await cuenta.propietario.get(`${RUTA_DE_REPORTES}/${planillaAjenaId}/exportar`);

    expect([pdf.estado, reporte.estado, excel.estado]).toEqual([404, 404, 404]);
  });
});
