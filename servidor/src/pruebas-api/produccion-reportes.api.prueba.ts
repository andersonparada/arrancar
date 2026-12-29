/** PRO-6: esperado contra real y tope del mes, quién los ve, el Excel y lo que pasa con los módulos apagados. */
import { beforeAll, describe, expect, it } from 'vitest';
import { filasDeExcel } from './soporte/apertura-por-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { enlazar } from './soporte/escenario-de-hechos-de-inventarios.js';
import { armarHechosDeLotes } from './soporte/escenario-de-hechos-de-lotes.js';
import { FECHA, anotar, gasto, lote, usuarioConBodegas } from './soporte/escenario-de-lotes.js';
import { prepararMermelada, type Mermelada } from './soporte/escenario-de-mermelada.js';

const REPORTES = '/api/produccion/reportes';
const DICIEMBRE = 'desde=2026-12-01&hasta=2026-12-31';

const entorno = usarEntornoApi();
let h: Awaited<ReturnType<typeof armarHechosDeLotes>>;
let m: Mermelada;

const propietario = () => h.e.cuenta.propietario;

async function cuentaDeSueldos(): Promise<string> {
  const raiz = { codigo: '7', nombre: 'Del mes', esDeDetalle: false, naturaleza: 'deudora', tipo: 'resultados' };
  expect((await propietario().post('/api/contabilidad/cuentas', raiz)).estado).toBe(201);
  const cuenta = await propietario().post('/api/contabilidad/cuentas', {
    ...{ codigo: '7.1', nombre: 'Sueldos', rubro: 'costo_de_produccion', esDeDetalle: true },
    ...{ naturaleza: 'deudora', tipo: 'resultados', claseDeFlujo: 'operacion' },
  });
  expect(cuenta.estado, JSON.stringify(cuenta.cuerpo)).toBe(201);
  const enlazado = await enlazar(propietario(), 'mano_de_obra_de_produccion', { cuentaId: cuenta.cuerpo.id });
  expect(enlazado.estado, JSON.stringify(enlazado.cuerpo)).toBe(200);
  return cuenta.cuerpo.id as string;
}

async function gastar(cuentaId: string, monto: string): Promise<void> {
  const respuesta = await propietario().post('/api/contabilidad/partidas', {
    ...{ tipo: 'diario', fecha: FECHA, glosa: 'Sueldos de producción del mes' },
    lineas: [
      { cuentaId, debe: monto, haber: '0' },
      { cuentaId: h.base.cuentas.gasto, debe: '0', haber: monto },
    ],
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  const hecha = await propietario().post(`/api/contabilidad/partidas/${respuesta.cuerpo.id}/contabilizar`, {});
  expect(hecha.estado, JSON.stringify(hecha.cuerpo)).toBeLessThan(300);
}

async function ver(clave: string) {
  const respuesta = await propietario().get(`${REPORTES}/${clave}?${DICIEMBRE}`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo;
}

beforeAll(async () => {
  h = await armarHechosDeLotes(entorno, 'reportesdelotes');
  const sueldos = await cuentaDeSueldos();
  await gastar(sueldos, '3000.00');
  m = await prepararMermelada(h.e);
  const datos = lote(h.e, m, { consumos: gasto(m, { fresaUsada: '80' }), manoDeObra: '2550.00' });
  await anotar(propietario(), datos);
});

describe('esperado contra real', () => {
  it('el lote A1: 98 de 100, lo que costó contra lo que debió costar y lo usado de cada ingrediente', async () => {
    const reporte = await ver('esperado-contra-real');

    expect(reporte.filas).toMatchObject([{ preparada: '100', buenos: '98', real: '3740.00' }]);
    expect(reporte.secciones[0].filas).toEqual(
      expect.arrayContaining([expect.objectContaining({ esperado: '75', usado: '80', deMas: '5', costo: '640.00' })]),
    );
  });
});

describe('tope del mes (caso J)', () => {
  it('2,550.00 de 3,000.00 quedan dentro; con otro lote de 650.00 se pasa en 200.00', async () => {
    const sueldos = (filas: { concepto: string }[]) => filas.find((f) => f.concepto === 'Mano de obra');
    expect(sueldos((await ver('tope-del-mes')).filas)).toMatchObject({ resto: '450.00', exceso: '0.00' });

    await anotar(propietario(), lote(h.e, m, { manoDeObra: '650.00' }));

    expect(sueldos((await ver('tope-del-mes')).filas)).toMatchObject({ pasado: '3200.00', exceso: '200.00' });
  });
});

describe('quién ve los reportes', () => {
  it('quien no ve costos tiene las cantidades y no los de dinero; sin su permiso, nada', async () => {
    const permisos = ['produccion.reportes.ver'];
    const sinCostos = await usuarioConBodegas(entorno, h.e, { nombres: 'Sara', permisos, bodegaIds: [h.e.bodegaId] });
    const otro = await usuarioConBodegas(entorno, h.e, {
      ...{ nombres: 'Toño', bodegaIds: [h.e.bodegaId], permisos: ['produccion.ordenes.ver'] },
    });

    const cantidades = await sinCostos.get(`${REPORTES}/esperado-contra-real?${DICIEMBRE}`);
    const conDinero = await sinCostos.get(`${REPORTES}/costo-y-margen?${DICIEMBRE}`);

    expect(cantidades.estado).toBe(200);
    expect(JSON.stringify(cantidades.cuerpo)).not.toMatch(/640\.00|3740\.00/);
    expect(cantidades.cuerpo.notas).toContain('PARCIAL: solo incluye lo de las bodegas que usted ve.');
    expect(conDinero.cuerpo.error.codigo).toBe('sin_permiso_de_costos');
    expect((await sinCostos.get(`${REPORTES}/esperado-contra-real/exportar`)).estado).toBe(403);
    expect((await otro.get(`${REPORTES}/esperado-contra-real`)).estado).toBe(403);
  });

  it('exporta a Excel con sus secciones', async () => {
    const excel = await propietario().get(`${REPORTES}/esperado-contra-real/exportar?${DICIEMBRE}`);

    expect(excel.estado).toBe(200);
    expect((await filasDeExcel(excel.cuerpo as Buffer)).length).toBeGreaterThan(0);
  });
});

describe('módulos apagados', () => {
  const modulo = (clave: string) => `/api/plataforma/cuentas/${h.e.cuenta.cuentaId}/modulos/${clave}`;

  it('sin Contabilidad no hay tope del mes; sin Producción no hay reportes', async () => {
    expect((await entorno.soporte.delete(modulo('contabilidad'))).estado).toBe(200);
    const tope = await propietario().get(`${REPORTES}/tope-del-mes`);
    const otro = await propietario().get(`${REPORTES}/estado-de-costo?${DICIEMBRE}`);
    expect(tope.estado).toBe(404);
    expect(otro.estado).toBe(200);
    expect(JSON.stringify(otro.cuerpo)).not.toMatch(/Contabilidad|vend/i);

    expect((await entorno.soporte.delete(modulo('produccion'))).estado).toBeLessThan(300);
    expect((await propietario().get(`${REPORTES}/estado-de-costo`)).estado).toBe(403);
  });
});
