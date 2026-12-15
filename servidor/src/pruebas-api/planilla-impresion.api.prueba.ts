/**
 * Recibos en PDF y reporte de la planilla (PL-7) por la API: permisos, montos, estado de la planilla, tope por
 * solicitud, límite por usuario, cabeceras y Excel.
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
const FUENTE = 'Acuerdo de prueba de impresión';
const RUTA_DE_REPORTES = '/api/planilla/reportes/planilla-del-periodo';
const PERMISOS_BASE = ['planilla.planillas.ver', 'planilla.grupos-de-pago.ver-todos', 'empresas.localidades.ver-todas'];
const MOTIVO = { motivoBajoMinimo: 'Acuerdo de la finca por temporada baja' };

let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let aprobador: ClienteApi;
let sinMontos: ClienteApi;
let soloReportes: ClienteApi;
let sinPermisoDeVer: ClienteApi;
let semanaActual = 0;

beforeAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = $1`, [FUENTE]);
  const alta = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: FUENTE,
  });
  if (alta.estado !== 201) throw new Error(`Cifra: ${alta.estado} ${JSON.stringify(alta.cuerpo)}`);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Impresión',
    usuario: 'propietarioimpresion',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta);
  const usuario = (nombres: string, permisos: string[]) =>
    crearUsuarioConPermisos(entorno, cuenta, { nombres, apellidos: 'De impresión', permisos });
  aprobador = await usuario('Aprobador', [
    ...PERMISOS_BASE,
    'planilla.montos.ver',
    'planilla.planillas.aprobar',
    'planilla.planillas.anular',
  ]);
  sinMontos = await usuario('Sin montos', [...PERMISOS_BASE, 'planilla.reportes.ver', 'planilla.reportes.exportar']);
  soloReportes = await usuario('Solo reportes', [...PERMISOS_BASE, 'planilla.montos.ver', 'planilla.reportes.ver']);
  sinPermisoDeVer = await usuario('Sin ver', ['planilla.montos.ver', 'planilla.reportes.ver']);
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = $1`, [FUENTE]);
});

/** Una planilla nueva con cinco días trabajados y ya calculada. */
async function planillaCalculada(): Promise<string> {
  const periodo = semanaActual;
  semanaActual += 1;
  const planilla = await crearPlanillaDeLaSemana(cuenta, escenario, periodo);
  const lunes = new Date(Date.UTC(2026, 2, 2 + 7 * periodo));
  const novedades = [0, 1, 2, 3, 4].map((dia) =>
    novedadDeDias(escenario, new Date(lunes.getTime() + dia * 86_400_000).toISOString().slice(0, 10)),
  );
  const registro = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/novedades`, { novedades });
  if (registro.estado !== 201) throw new Error(`Novedades: ${registro.estado} ${JSON.stringify(registro.cuerpo)}`);
  const calculo = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/calcular`, {});
  if (calculo.estado !== 200) throw new Error(`Cálculo: ${calculo.estado} ${JSON.stringify(calculo.cuerpo)}`);
  return planilla.id;
}

const pdfDe = (planillaId: string, cliente: ClienteApi = cuenta.propietario, consulta = '') =>
  cliente.get(`${RUTA_DE_PLANILLAS}/${planillaId}/recibos.pdf${consulta}`);

describe('recibos en PDF', () => {
  it('entrega un PDF de la planilla con cabeceras que no guardan salarios en caché', async () => {
    const planillaId = await planillaCalculada();

    const respuesta = await pdfDe(planillaId);

    expect(respuesta.estado).toBe(200);
    expect(respuesta.cabeceras['content-type']).toBe('application/pdf');
    expect(respuesta.cabeceras['cache-control']).toBe('private, no-store');
    expect(String(respuesta.cabeceras['content-disposition'])).toMatch(/^inline; filename="recibo-2026-\d+-\d+\.pdf"$/);
    expect((respuesta.cuerpo as Buffer).subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('pide los recibos de un trabajador, y uno que no tiene recibo no se encuentra', async () => {
    const planillaId = await planillaCalculada();

    const suyo = await pdfDe(planillaId, cuenta.propietario, `?trabajadorId=${escenario.trabajadorId}`);
    const ajeno = await pdfDe(planillaId, cuenta.propietario, `?trabajadorId=${planillaId}`);

    expect(suyo.estado).toBe(200);
    expect(ajeno.estado).toBe(404);
  });

  it('exige ver la planilla y ver montos', async () => {
    const planillaId = await planillaCalculada();

    const sinVer = await pdfDe(planillaId, sinPermisoDeVer);
    const sinDinero = await pdfDe(planillaId, sinMontos);

    expect(sinVer.estado).toBe(403);
    expect(sinDinero.estado).toBe(400);
    expect(sinDinero.cuerpo.error.codigo).toBe('montos_sin_permiso');
  });

  it('una planilla sin recibos responde 422 y una anulada no se imprime', async () => {
    const vacia = await crearPlanillaDeLaSemana(cuenta, escenario, 60);
    const planillaId = await planillaCalculada();
    await aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, MOTIVO);
    await aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/anular`, { motivo: 'Grupo equivocado' });

    const sinRecibos = await pdfDe(vacia.id);
    const anulada = await pdfDe(planillaId);

    expect(sinRecibos.cuerpo.error.codigo).toBe('planilla_sin_recibos');
    expect(anulada.estado).toBe(422);
    expect(anulada.cuerpo.error.codigo).toBe('planilla_no_imprimible');
  });

  it('la empresa puede exigir que la planilla esté aprobada antes de imprimir', async () => {
    const clave = '/api/configuracion/planilla.recibos_pdf.permitir_sin_aprobar';
    const planillaId = await planillaCalculada();
    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: cuenta.empresaId });
    const fijada = await entorno.soporte.put(clave, { nivel: 'empresa', valor: false });
    expect(fijada.estado, JSON.stringify(fijada.cuerpo)).toBe(204);

    const antes = await pdfDe(planillaId);
    await aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, MOTIVO);
    const despues = await pdfDe(planillaId);
    await entorno.soporte.delete(`${clave}?nivel=empresa`);

    expect(antes.cuerpo.error.codigo).toBe('planilla_no_imprimible');
    expect(despues.estado).toBe(200);
  });

  it('la petición 11 del minuto de un usuario responde 429', async () => {
    const planillaId = await planillaCalculada();
    const estados: number[] = [];

    for (let i = 0; i < 11; i += 1) estados.push((await pdfDe(planillaId, aprobador)).estado);

    expect(estados.slice(0, 10).every((estado) => estado === 200)).toBe(true);
    expect(estados[10]).toBe(429);
  });
});

describe('reporte de la planilla del período', () => {
  it('trae el recibo con sus conceptos en columnas y la suma, y no se guarda en caché', async () => {
    const planillaId = await planillaCalculada();

    const respuesta = await soloReportes.get(`${RUTA_DE_REPORTES}/${planillaId}`);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cabeceras['cache-control']).toBe('private, no-store');
    expect(respuesta.cuerpo.filas).toHaveLength(1);
    expect(respuesta.cuerpo.columnas.map((c: { codigo: string }) => c.codigo)).toContain('JORNAL');
    expect(respuesta.cuerpo.totales.neto).toBe(respuesta.cuerpo.filas[0].neto);
    expect(respuesta.cuerpo.empresa.nombre).toBeTruthy();
  });

  it('sin ver montos no hay reporte y sin permiso de reportes tampoco', async () => {
    const planillaId = await planillaCalculada();

    const sinDinero = await sinMontos.get(`${RUTA_DE_REPORTES}/${planillaId}`);
    const sinPermiso = await aprobador.get(`${RUTA_DE_REPORTES}/${planillaId}`);

    expect(sinDinero.cuerpo.error.codigo).toBe('montos_sin_permiso');
    expect(sinPermiso.estado).toBe(403);
  });

  it('exportar exige su propio permiso y entrega un Excel', async () => {
    const planillaId = await planillaCalculada();

    const sinExportar = await soloReportes.get(`${RUTA_DE_REPORTES}/${planillaId}/exportar`);
    const excel = await cuenta.propietario.get(`${RUTA_DE_REPORTES}/${planillaId}/exportar`);

    expect(sinExportar.estado).toBe(403);
    expect(excel.estado).toBe(200);
    expect(String(excel.cabeceras['content-disposition'])).toMatch(/^attachment; filename="planilla-2026-\d+\.xlsx"$/);
    expect((excel.cuerpo as Buffer).subarray(0, 2).toString()).toBe('PK');
  });
});
