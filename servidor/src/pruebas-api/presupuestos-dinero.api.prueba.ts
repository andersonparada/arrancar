/** «Dinero por mes» por la API: lo previsto, la factura, las marcas, los impuestos y quién los ve. */
import { beforeAll, describe, expect, it } from 'vitest';
import { obtenerRegistroModulos } from '../modulos/core/modulos-sistema/registro-global.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  consultar,
  HOY,
  prepararEscenario,
  primerDiaDelMes,
  type EscenarioDeDocumentos,
} from './soporte/escenario-de-documentos.js';
import { presupuestoContraReal, RUTA_DE_PRESUPUESTOS } from './soporte/presupuesto-contra-real.js';

const RUTA = '/api/presupuestos/dinero';
const MODULOS = ['terceros', 'libro-de-compras', 'bancos', 'cuentas-por-pagar', 'presupuestos'];

const entorno = usarEntornoApi();
let escenario: EscenarioDeDocumentos;
let abono = '';
let ventas = '';
const { concepto, rubro, presupuesto, documento } = presupuestoContraReal(() => escenario);
const propietario = () => escenario.cuenta.propietario;

const MES = primerDiaDelMes(0);

interface Mes {
  mes: string;
  empieza: string;
  entra: string;
  sale: string;
  termina: string;
  lineas: { origen: string; monto: string }[];
  impuestos: { clase: string; monto: string; ajustado: boolean }[];
}

interface Dinero {
  meses: Mes[];
  porResponder: { renglonId: string; monto: string }[];
  seguimientos: { id: string; renglonId: string; accion: string; monto: string }[];
  avisos: string[];
}

/** Las acciones del dinero siguen en preparación hasta su pantalla: se publican en el registro de esta corrida. */
function publicarPermisos(): void {
  for (const modulo of obtenerRegistroModulos().listar())
    for (const permiso of modulo.permisos)
      if (permiso.clave.startsWith('presupuestos.dinero.')) permiso.enPreparacion = false;
}

async function dinero(meses = 3): Promise<Dinero> {
  const respuesta = await propietario().get(`${RUTA}?meses=${meses}`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo as unknown as Dinero;
}

let renglonDeVentas = '';

beforeAll(async () => {
  publicarPermisos();
  escenario = await prepararEscenario(entorno, 'dineromes', MODULOS);
  const conceptoDeAbono = await concepto();
  escenario = { ...escenario, conceptoId: conceptoDeAbono };
  abono = await rubro({ mide: 'gasto', conceptoIds: [conceptoDeAbono] });
  ventas = await rubro({ mide: 'ingreso' });
  const id = await presupuesto(MES, [
    { rubroId: ventas, mes: MES, monto: '20000' },
    { rubroId: abono, mes: MES, monto: '5000' },
  ]);
  const aprobado = await propietario().post(`${RUTA_DE_PRESUPUESTOS}/${id}/aprobar`, {});
  expect(aprobado.estado, JSON.stringify(aprobado.cuerpo)).toBeLessThan(300);
  const [renglon] = await consultar<{ id: string }>('select id from presupuestos.renglones where rubro_id = $1', [
    ventas,
  ]);
  renglonDeVentas = renglon!.id;
});

describe('dinero por mes', () => {
  it('termina = empieza + entra − sale, con lo previsto, el IVA y su pago el mes siguiente', async () => {
    const [primero, segundo] = (await dinero()).meses;

    expect(primero).toMatchObject({
      mes: MES,
      empieza: '0.00',
      entra: '22400.00',
      sale: '5600.00',
      termina: '16800.00',
    });
    expect(segundo!.impuestos).toMatchObject([{ clase: 'iva', monto: '1800.00' }]);
    expect(segundo).toMatchObject({ sale: '1800.00', termina: '15000.00' });
  });

  it('la factura consume lo previsto y su deuda sale una sola vez', async () => {
    await documento({
      fechaEmision: HOY,
      lineas: [{ conceptoId: escenario.conceptoId, total: '2240' }],
      destinoDePago: 'cuentas-por-pagar',
    });

    const [primero, segundo] = (await dinero()).meses;
    const salidas = Number(primero!.sale) + Number(segundo!.sale);

    // 2,240 de la factura, 3,000 más IVA que faltan y el IVA de 2,400 − 240 − 360.
    expect(salidas).toBeCloseTo(2240 + 3360 + 1800, 2);
  });

  it('se marca, se ve la marca y se deshace, con auditoría', async () => {
    const marcado = await propietario().post(`${RUTA}/marcas`, {
      renglonId: renglonDeVentas,
      mes: MES,
      accion: 'quitar',
    });
    expect(marcado.estado, JSON.stringify(marcado.cuerpo)).toBe(204);
    const { seguimientos, meses } = await dinero();
    expect(meses[0]!.entra).toBe('0.00');
    expect(seguimientos).toMatchObject([{ accion: 'quitar', monto: '20000.00' }]);

    expect((await propietario().delete(`${RUTA}/marcas/${seguimientos[0]!.id}`)).estado).toBe(204);

    expect((await dinero()).meses[0]!.entra).toBe('22400.00');
    const auditoria = await consultar<{ accion: string }>(
      `select accion from core.auditoria where empresa_id = $1 and recurso = 'presupuestos.dinero' order by creado_en`,
      [escenario.cuenta.empresaId],
    );
    expect(auditoria.map(({ accion }) => accion)).toEqual(['anular', 'eliminar']);
  });

  it('mover una parte y después el resto del mes original guarda de qué mes sale cada una', async () => {
    const mover = (monto: string, meses: number) =>
      propietario().post(`${RUTA}/marcas`, {
        renglonId: renglonDeVentas,
        accion: 'mover',
        mes: MES,
        monto,
        mesNuevo: primerDiaDelMes(meses),
      });
    expect((await mover('5000', 2)).estado).toBe(204);
    expect((await mover('15000', 1)).estado).toBe(204);

    const { seguimientos, meses } = await dinero();

    expect(seguimientos).toMatchObject([{ mesOrigen: MES }, { mesOrigen: MES }]);
    expect(meses.map((mes) => mes.entra)).toEqual(['0.00', '16800.00', '5600.00']);
    for (const { id } of seguimientos) await propietario().delete(`${RUTA}/marcas/${id}`);
  });

  it('el impuesto se cambia y se vuelve al calculado', async () => {
    const llave = { mes: primerDiaDelMes(1), clase: 'iva' };
    expect((await propietario().put(`${RUTA}/impuestos`, { ...llave, monto: '100' })).estado).toBe(204);
    expect((await dinero()).meses[1]!.impuestos).toMatchObject([{ monto: '100.00', ajustado: true }]);

    const vuelto = await propietario().delete(`${RUTA}/impuestos?mes=${llave.mes}&clase=iva`);

    expect(vuelto.estado, JSON.stringify(vuelto.cuerpo)).toBe(204);
    expect((await dinero()).meses[1]!.impuestos).toMatchObject([{ ajustado: false }]);
  });

  it('responde cada módulo activo por su parte: bancos, cuentas, ventas, planilla y siembras', async () => {
    const todos = [...MODULOS, 'caja-chica', 'cuentas-por-cobrar', 'libro-de-ventas', 'contabilidad', 'planilla'];
    const completo = await prepararEscenario(entorno, 'dinerotodo', [...todos, 'parcelas', 'inventarios', 'cultivos']);

    const respuesta = await completo.cuenta.propietario.get(`${RUTA}?meses=2`);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo.meses).toHaveLength(2);
    expect(respuesta.cuerpo.avisos).toContain('sin_presupuesto_principal');
  });

  it('rechaza más meses de los que hay y montos negativos', async () => {
    expect((await propietario().get(`${RUTA}?meses=25`)).estado).toBe(400);
    const negativo = { mes: primerDiaDelMes(1), clase: 'iva', monto: '-1' };
    expect((await propietario().put(`${RUTA}/impuestos`, negativo)).estado).toBe(400);
  });

  it('otra empresa no ve ni deshace las marcas', async () => {
    await propietario().post(`${RUTA}/marcas`, { renglonId: renglonDeVentas, mes: MES, accion: 'quitar', monto: '1' });
    const [marca] = (await dinero()).seguimientos;
    const ajeno = await prepararEscenario(entorno, 'dineroajeno', MODULOS);

    const respuesta = await ajeno.cuenta.propietario.delete(`${RUTA}/marcas/${marca!.id}`);

    expect(respuesta.estado).toBe(404);
    expect((await ajeno.cuenta.propietario.get(RUTA)).cuerpo.seguimientos).toEqual([]);
  });
});
