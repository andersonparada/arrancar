/** Presupuesto contra real con Contabilidad: gasto e ingreso salen de las partidas contabilizadas. */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { comoPropietario, sinDisparador } from './soporte/consultas-de-propietario.js';
import { consultar, haceDias, prepararEscenario } from './soporte/escenario-de-documentos.js';
import {
  enlazarRol,
  iniciarContabilidad,
  MODULOS_DE_HECHOS,
  RUTA_DE_PARTIDAS,
  type EscenarioDeHechos,
} from './soporte/escenario-de-hechos-api.js';
import { presupuestoContraReal } from './soporte/presupuesto-contra-real.js';

const entorno = usarEntornoApi();
let escenario: EscenarioDeHechos;
const { rubro, presupuesto, documento, reporte, fila } = presupuestoContraReal(() => escenario);
const propietario = () => escenario.cuenta.propietario;

const EMISION = haceDias(3);
const ANIO = Number(EMISION.slice(0, 4));
const MES = `${EMISION.slice(0, 7)}-01`;

beforeAll(async () => {
  const modulos = [...MODULOS_DE_HECHOS, 'presupuestos'];
  const base = await prepararEscenario(entorno, 'contrareal', modulos);
  await base.cuenta.propietario.put(`/api/empresas/${base.cuenta.empresaId}/carga-inicial`, {
    fechaDeInicio: '2025-01-01',
  });
  escenario = { ...base, cuentas: await iniciarContabilidad(base, '2025-01-01') };
});

async function cuentaDeResultados(codigo: string, rubroContable: string, naturaleza = 'deudora'): Promise<string> {
  const respuesta = await propietario().post('/api/contabilidad/cuentas', {
    ...{ codigo, nombre: `Cuenta ${codigo}`, esDeDetalle: true, naturaleza, tipo: 'resultados' },
    rubro: rubroContable,
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.id as string;
}

interface Asiento {
  fecha: string;
  debe: string;
  haber: string;
  monto: string;
  periodo13?: boolean;
  tipo?: string;
}

/** Una partida manual de dos líneas; sin `contabilizar`, queda en borrador. */
async function partida({ debe, haber, monto, ...datos }: Asiento, contabilizar = true): Promise<string> {
  const creada = await propietario().post(RUTA_DE_PARTIDAS, {
    ...{ tipo: 'diario', glosa: 'Partida de prueba', referenciaDeRespaldo: 'Hoja', ...datos },
    lineas: [
      { cuentaId: debe, debe: monto, haber: '0' },
      { cuentaId: haber, debe: '0', haber: monto },
    ],
  });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  if (contabilizar) {
    const hecha = await propietario().post(`${RUTA_DE_PARTIDAS}/${creada.cuerpo.id}/contabilizar`, {});
    expect(hecha.estado, JSON.stringify(hecha.cuerpo)).toBe(200);
  }
  return creada.cuerpo.id as string;
}

const enElAnio = (rubroId: string, monto: string) => presupuesto(`${ANIO}-01-01`, [{ rubroId, mes: MES, monto }]);

describe('contra Contabilidad', () => {
  it('cuenta lo contabilizado menos sus abonos, y la factura en espera baja el disponible', async () => {
    const { gasto, proveedores, iva } = escenario.cuentas;
    const rubroId = await rubro({ mide: 'gasto', cuentaIds: [gasto] });
    const presupuestoId = await enElAnio(rubroId, '10000');
    await documento({ fechaEmision: EMISION, lineas: [{ conceptoId: escenario.conceptoId, total: '3360' }] });
    await partida({ fecha: EMISION, debe: gasto, haber: proveedores, monto: '500' });
    await partida({ fecha: EMISION, debe: proveedores, haber: gasto, monto: '200' });
    await partida({ fecha: EMISION, debe: gasto, haber: proveedores, monto: '900' }, false);

    expect(await fila(presupuestoId, rubroId)).toMatchObject({
      real: '3300.00',
      facturadoSinContabilizar: '0.00',
      disponible: '6700.00',
    });

    const [enlace] = await consultar<{ id: string }>(
      `select id from contabilidad.enlaces where empresa_id = $1 and rol = 'iva_credito_fiscal'`,
      [escenario.cuenta.empresaId],
    );
    await propietario().delete(`/api/contabilidad/enlaces/${enlace!.id}`);
    await documento({ fechaEmision: EMISION, lineas: [{ conceptoId: escenario.conceptoId, total: '4480' }] });

    expect(await fila(presupuestoId, rubroId)).toMatchObject({
      real: '3300.00',
      facturadoSinContabilizar: '4000.00',
      disponible: '2700.00',
    });
    await enlazarRol(escenario, { rol: 'iva_credito_fiscal', llave: null, cuentaId: iva });
  });

  it('el período 13 va aparte y suma en el año; la partida de cierre no cuenta', async () => {
    const gasto = await cuentaDeResultados('2.2', 'gastos_de_administracion');
    const { proveedores } = escenario.cuentas;
    const rubroId = await rubro({ mide: 'gasto', cuentaIds: [gasto] });
    const presupuestoId = await presupuesto('2025-01-01', [{ rubroId, mes: '2025-12-01', monto: '100000' }]);
    const asiento = (fecha: string, monto: string) => ({ fecha, debe: gasto, haber: proveedores, monto });
    await partida(asiento('2025-11-30', '88000'));
    await partida(asiento('2025-12-15', '8000'));
    await partida({ ...asiento('2025-12-31', '1500'), periodo13: true, tipo: 'ajuste' });
    const cierre = await partida({
      fecha: '2025-12-31',
      debe: proveedores,
      haber: gasto,
      monto: '97500',
      periodo13: true,
      tipo: 'ajuste',
    });
    await sinDisparador('contabilidad.partidas', 'user', () =>
      comoPropietario(`update contabilidad.partidas set tipo = 'cierre' where id = $1`, [cierre]),
    );

    const resultado = await fila(presupuestoId, rubroId);

    expect(resultado.porMes.find((m) => m.mes === '2025-12-01')?.real).toBe('8000.00');
    expect(resultado.ajustes).toEqual([{ anio: 2025, monto: '1500.00', sumaEnElTotal: true }]);
    expect(resultado).toMatchObject({ real: '97500.00', disponible: '2500.00' });
  });

  it('con «Sin rubro» y el costo de lo vendido, cuadra con la utilidad del Estado de resultados', async () => {
    const { proveedores } = escenario.cuentas;
    const ventas = await cuentaDeResultados('2.3', 'ingresos_ordinarios', 'acreedora');
    const sueltos = await cuentaDeResultados('2.4', 'gastos_financieros');
    const costo = await cuentaDeResultados('2.5', 'costo_de_ventas');
    await partida({ fecha: EMISION, debe: proveedores, haber: ventas, monto: '50000' });
    await partida({ fecha: EMISION, debe: sueltos, haber: proveedores, monto: '1600' });
    await partida({ fecha: EMISION, debe: costo, haber: proveedores, monto: '2400' });
    const presupuestoId = await presupuesto(`${ANIO}-01-01`, []);

    const resultado = await reporte(presupuestoId);
    const estado = await propietario().get(
      `/api/contabilidad/reportes/estado-de-resultados?desde=${ANIO}-01-01&hasta=${ANIO}-12-31`,
    );

    const centavos = (texto: string) => Math.round(Number(texto) * 100);
    const suma = (lista: (string | null)[]) => lista.reduce((total, uno) => total + centavos(uno ?? '0'), 0);
    const de = (mide: string) => resultado.secciones.find((s: { mide: string }) => s.mide === mide);
    const gastos = [...de('gasto').rubros.map((r: { real: string }) => r.real), de('gasto').sinRubro?.real ?? null];
    const utilidad = suma([de('ingreso').sinRubro.real]) - suma([...gastos, resultado.costoDeLoVendido.real]);
    const neta = estado.cuerpo.utilidades.find((u: { clave: string }) => u.clave === 'utilidad_neta');
    expect(resultado.costoDeLoVendido.real).toBe('2400.00');
    expect(utilidad).toBe(centavos(neta.actual));
  });

  // Va al final: con un presupuesto aprobado, ligar cuentas a un rubro pide motivo.
  it('aprobado contra el Libro, con Contabilidad encendida el ingreso se sigue comparando', async () => {
    const ventas = await cuentaDeResultados('2.6', 'ingresos_ordinarios', 'acreedora');
    const rubroId = await rubro({ mide: 'ingreso', cuentaIds: [ventas] });
    const presupuestoId = await enElAnio(rubroId, '1000');
    await propietario().post(`/api/presupuestos/presupuestos/${presupuestoId}/aprobar`, {});
    await sinDisparador('presupuestos.presupuestos', 'user', () =>
      comoPropietario(`update presupuestos.presupuestos set fuente_del_real = 'libro_de_compras' where id = $1`, [
        presupuestoId,
      ]),
    );
    await partida({ fecha: EMISION, debe: escenario.cuentas.proveedores, haber: ventas, monto: '400' });

    expect(await fila(presupuestoId, rubroId)).toMatchObject({ motivoSinComparar: null, real: '400.00' });
    expect((await reporte(presupuestoId)).avisos).toContain('gasto_del_libro_por_aprobacion');
  });
});
