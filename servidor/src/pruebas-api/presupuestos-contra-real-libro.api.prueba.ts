/** Presupuesto contra real sin Contabilidad: lo gastado sale del Libro de compras. */
import { beforeAll, describe, expect, it } from 'vitest';
import { MODULOS_DE_CUENTAS_POR_PAGAR } from './soporte/cuentas-por-pagar.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  HOY,
  prepararEscenario,
  primerDiaDelMes,
  RUTA_DOCUMENTOS,
  type EscenarioDeDocumentos,
} from './soporte/escenario-de-documentos.js';
import { crearUsuarioConPermisos, darDeAltaCuenta } from './soporte/escenarios.js';
import { presupuestoContraReal, RUTA_DE_PRESUPUESTOS } from './soporte/presupuesto-contra-real.js';

const entorno = usarEntornoApi();
let escenario: EscenarioDeDocumentos;
const { concepto, rubro, presupuesto, documento, reporte, fila } = presupuestoContraReal(() => escenario);

const MES_ANTERIOR = primerDiaDelMes(-1);
const ESTE_MES = primerDiaDelMes(0);

beforeAll(async () => {
  escenario = await prepararEscenario(entorno, 'contralibro', [...MODULOS_DE_CUENTAS_POR_PAGAR, 'presupuestos']);
});

/** Un rubro de su propio concepto, con Q10,000 presupuestados este mes. */
async function rubroConPlan(mide = 'gasto', mesInicial = MES_ANTERIOR) {
  const conceptoId = await concepto();
  const rubroId = await rubro({ mide, conceptoIds: [conceptoId] });
  const presupuestoId = await presupuesto(mesInicial, [{ rubroId, mes: ESTE_MES, monto: '10000' }]);
  const linea = (total: string, extra = {}) => ({ lineas: [{ conceptoId, total, ...extra }] });
  return { conceptoId, rubroId, presupuestoId, linea };
}

const notaDeCredito = (facturaId: string, lineas: object) => ({
  tipoDte: 'NCRE',
  documentoAfectadoId: facturaId,
  serie: 'N',
  ...lineas,
});

const mesDe = (porMes: { mes: string; real: string | null }[], mes: string) => porMes.find((m) => m.mes === mes)?.real;

describe('contra el Libro de compras', () => {
  it('el gasto va sin el IVA que da crédito, y la nota de crédito resta en su mes', async () => {
    const plan = await rubroConPlan();
    const factura = await documento({ fechaEmision: MES_ANTERIOR, ...plan.linea('5600') });
    await documento(notaDeCredito(factura, plan.linea('1120')));

    const resultado = await fila(plan.presupuestoId, plan.rubroId);

    expect(mesDe(resultado.porMes, MES_ANTERIOR)).toBe('5000.00');
    expect(mesDe(resultado.porMes, ESTE_MES)).toBe('-1000.00');
    expect(resultado).toMatchObject({ real: '4000.00', disponible: '6000.00' });
  });

  it('la nota de una compra anterior al presupuesto va aparte y no libera presupuesto', async () => {
    const plan = await rubroConPlan('gasto', ESTE_MES);
    // La suma es de toda la empresa: se mira cuánto le agrega esta nota.
    const apartado = async () => Number((await reporte(plan.presupuestoId)).notasDeComprasAnteriores.gasto);
    const antes = await apartado();
    const factura = await documento({ fechaEmision: MES_ANTERIOR, ...plan.linea('5600') });
    await documento(notaDeCredito(factura, plan.linea('1120')));

    expect(await fila(plan.presupuestoId, plan.rubroId)).toMatchObject({ real: '0.00', disponible: '10000.00' });
    expect((await apartado()) - antes).toBe(1000);
  });

  it('la compra sin factura electrónica, anotada como recibo, cuenta por su total y no es gasto', async () => {
    const plan = await rubroConPlan('compra');
    const gasto = await rubro({ mide: 'gasto', conceptoIds: [plan.conceptoId] });
    const recibo = { tipo: 'recibo', autorizacionFel: null, serie: null, motivoFueraDelLibro: 'sin_fel' };
    await documento({ ...recibo, ...plan.linea('2800', { esInventario: true }) });

    expect(await fila(plan.presupuestoId, plan.rubroId)).toMatchObject({ real: '2800.00', disponible: '7200.00' });
    expect(await fila(plan.presupuestoId, gasto)).toMatchObject({ real: '2800.00' });
    expect((await reporte(plan.presupuestoId)).avisos).toEqual(['sin_contabilidad', 'compras_sin_documento']);
  });

  it('sin Inventarios, lo facturado de un rubro de compra cuenta aunque nadie lo marque de bodega', async () => {
    const plan = await rubroConPlan('compra');
    await documento(plan.linea('5600'));

    expect(await fila(plan.presupuestoId, plan.rubroId)).toMatchObject({ real: '5000.00', disponible: '5000.00' });
  });

  it('anulada por su emisor queda en su mes y resta en el de la anulación; por error, desaparece', async () => {
    const plan = await rubroConPlan();
    const anular = async (causa: string) => {
      const id = await documento({ fechaEmision: MES_ANTERIOR, ...plan.linea('2240') });
      const ruta = `${RUTA_DOCUMENTOS}/${id}/anular`;
      const respuesta = await escenario.cuenta.propietario.post(ruta, { causa, motivo: 'No corresponde' });
      expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    };
    await anular('error_de_captura');
    await anular('fel_anulada_por_el_emisor');

    const resultado = await fila(plan.presupuestoId, plan.rubroId);

    expect(mesDe(resultado.porMes, MES_ANTERIOR)).toBe('2000.00');
    expect(mesDe(resultado.porMes, HOY.slice(0, 7) + '-01')).toBe('-2000.00');
    expect(resultado.real).toBe('0.00');
  });

  it('lo que no tiene rubro sale en «Sin rubro», y un ingreso no se compara', async () => {
    const plan = await rubroConPlan();
    const suelto = await concepto();
    await documento({ lineas: [{ conceptoId: suelto, total: '560' }] });
    const ingreso = await rubro({ mide: 'ingreso' });
    const conIngreso = await presupuesto(MES_ANTERIOR, [{ rubroId: ingreso, mes: ESTE_MES, monto: '500' }]);

    const { secciones } = await reporte(plan.presupuestoId);
    const gastos = secciones.find((s: { mide: string }) => s.mide === 'gasto');

    expect(gastos.sinRubro.detalle).toContainEqual(expect.objectContaining({ id: suelto, monto: '500.00' }));
    expect(await fila(conIngreso, ingreso)).toMatchObject({
      motivoSinComparar: 'sin_contabilidad',
      real: null,
      disponible: null,
    });
  });

  it('con solo «ver presupuestos» no se entrega el detalle de lo que no tiene rubro', async () => {
    const plan = await rubroConPlan();
    await documento({ lineas: [{ conceptoId: await concepto(), total: '560' }] });
    const soloVer = await crearUsuarioConPermisos(entorno, escenario.cuenta, {
      ...{ nombres: 'Solo', apellidos: 'Presupuesto' },
      permisos: ['presupuestos.presupuestos.ver'],
    });

    const { cuerpo } = await soloVer.get(`${RUTA_DE_PRESUPUESTOS}/${plan.presupuestoId}/contra-real`);
    const gastos = cuerpo.secciones.find((s: { mide: string }) => s.mide === 'gasto');

    expect(gastos.sinRubro).toMatchObject({ detalle: [], detalleOculto: true });
    expect(Number(gastos.sinRubro.real)).toBeGreaterThan(0);
  });

  it('lo entrega en Excel solo a quien puede exportar', async () => {
    const plan = await rubroConPlan();
    await documento(plan.linea('5600'));
    const ruta = `${RUTA_DE_PRESUPUESTOS}/${plan.presupuestoId}/contra-real/exportar`;
    const soloVer = await crearUsuarioConPermisos(entorno, escenario.cuenta, {
      ...{ nombres: 'Mira', apellidos: 'Nomas' },
      permisos: ['presupuestos.presupuestos.ver'],
    });

    const excel = await escenario.cuenta.propietario.get(ruta);

    expect(excel.estado).toBe(200);
    expect((await soloVer.get(ruta)).estado).toBe(403);
  });

  it('pide «ver» y otra cuenta no lo encuentra', async () => {
    const plan = await rubroConPlan();
    const ruta = `${RUTA_DE_PRESUPUESTOS}/${plan.presupuestoId}/contra-real`;
    const sinVer = await crearUsuarioConPermisos(entorno, escenario.cuenta, {
      ...{ nombres: 'Sin', apellidos: 'Montos' },
      permisos: ['presupuestos.presupuestos.crear'],
    });
    const modulos = ['presupuestos'];
    const otra = await darDeAltaCuenta(entorno, { nombre: 'Ajena', usuario: 'cuentaajena', modulos });

    expect((await sinVer.get(ruta)).estado).toBe(403);
    expect((await otra.propietario.get(ruta)).estado).toBe(404);
  });
});
