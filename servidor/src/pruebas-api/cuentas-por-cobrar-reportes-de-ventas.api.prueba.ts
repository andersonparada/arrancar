/**
 * VCJ-7: los reportes de ventas, caja y auditoría con datos reales (cierre de turno, anulación, pedido, contado en la
 * caja directa), su Excel, sus permisos y la marca PARCIAL.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { fijarTopeDeCobroDirecto, P, TURNOS } from './ventas-y-cobros.soporte.js';
import {
  anular,
  deCien,
  funciones,
  nuevoCliente,
  pedidoCon,
  prepararVcj8,
  vender,
  type EscenarioVcj8,
} from './ventas-vcj8.soporte.js';

const REPORTES = `/api/${P}/reportes`;
const DE_VENTAS = [
  'ventas-del-periodo',
  'ventas-de-control',
  'ventas-por-producto',
  'ventas-sin-descarga',
  'descuentos-y-anulaciones',
  'pedidos-sin-entregar',
  'documentos-por-venta-anulada',
  'cierres-de-caja',
  'faltantes-y-sobrantes',
  'movimientos-de-caja',
  'efectivo-en-transito',
  'recibos-anulados',
  'continuidad-de-numeracion',
  'auditoria',
  'funciones-apagadas',
];
const PERIODO = `desde=${HOY}&hasta=${HOY}`;

const entorno = usarEntornoApi();
let e: EscenarioVcj8;
let sinControlId: string;

beforeAll(async () => {
  e = await prepararVcj8(entorno, 'Reportesventas');
  await vender(e, deCien(e));
  const anulada = await vender(e, deCien(e));
  expect((await anular(e, anulada)).estado).toBe(200);
  await vender(e, { lineas: [{ productoId: e.productos.combo, cantidad: '1' }], pagos: [pago('10.00')] });
  await vender(e, deCien(e, '40.00', pedidoCon(await nuevoCliente(e, 'Cliente del pedido'))));
  await fijarTopeDeCobroDirecto(entorno, e.cuenta.empresaId, 1000);
  await funciones(e.cuenta.empresaId, { caja: false });
  await vender(e, { cajaId: e.cajaDirectaId, pagos: [pago('50.00')] });
  await funciones(e.cuenta.empresaId, { caja: true });
  await cerrarConFaltante();
  const permisos = ['reportes-de-ventas.ver', 'reportes-de-ventas.exportar', 'reportes-de-ventas.ver-control'];
  sinControlId = (await e.sinControl.get('/api/sesion')).cuerpo.usuario.id;
  await dar(e.encargadoId, [...permisos, 'auditoria.ver', 'cajas.ver-todas']);
});

/** Permisos directos de la cuenta; así no se crean más usuarios (el inicio de sesión tiene límite). */
async function dar(usuarioId: string, permisos: string[]): Promise<void> {
  for (const permiso of permisos) {
    await comoPropietario('insert into core.usuario_permisos (cuenta_id, usuario_id, permiso) values ($1, $2, $3)', [
      e.cuenta.cuentaId,
      usuarioId,
      `${P}.${permiso}`,
    ]);
  }
}

const pago = (monto: string) => ({ medioId: e.medios.efectivo, monto });

async function cerrarConFaltante(): Promise<void> {
  const conteo = [{ denominacion: '100.00', cantidad: 1 }];
  const arqueo = await e.dueno.post(`${TURNOS}/${e.turnoId}/arqueos`, {
    clase: 'de_cierre',
    conteo,
    motivoDeDiferencia: 'Falta dinero',
  });
  expect(arqueo.estado, JSON.stringify(arqueo.cuerpo)).toBe(201);
  const cierre = await e.dueno.post(`${TURNOS}/${e.turnoId}/cerrar`);
  expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
}

const reporte = async (nombre: string, consulta = PERIODO) => {
  const respuesta = await e.dueno.get(`${REPORTES}/${nombre}?${consulta}`);
  expect(respuesta.estado, `${nombre}: ${JSON.stringify(respuesta.cuerpo)}`).toBe(200);
  return respuesta.cuerpo;
};
const totales = (cuerpo: { totales: { clave: string; valor: string }[] }) =>
  Object.fromEntries(cuerpo.totales.map(({ clave, valor }) => [clave, valor]));
const filas = (cuerpo: { secciones: { clave: string; filas: Record<string, unknown>[] }[] }, clave: string) =>
  cuerpo.secciones.find((seccion) => seccion.clave === clave)!.filas;

describe('reportes de ventas y caja', () => {
  it.each(DE_VENTAS)('«%s» responde y se exporta a Excel', async (nombre) => {
    expect((await reporte(nombre)).parcial).toBe(false);
    // El Excel admite 10 por minuto por usuario: se reparte entre dos.
    const quien = DE_VENTAS.indexOf(nombre) % 2 === 0 ? e.dueno : e.encargado;
    const excel = await quien.get(`${REPORTES}/${nombre}/exportar?${PERIODO}`);
    expect(excel.estado, JSON.stringify(excel.cuerpo)).toBe(200);
  });

  it('las ventas del período restan lo anulado y dicen lo que dejó fuera el filtro de caja', async () => {
    expect(totales(await reporte('ventas-del-periodo'))).toMatchObject({ anulado: '100.00', neto: '160.00' });
    const deLaCaja = await reporte('ventas-del-periodo', `${PERIODO}&cajaId=${e.cajaId}`);
    expect(totales(deLaCaja)).toMatchObject({ neto: '110.00' });
    expect(deLaCaja.notas).toContain('Fuera del filtro de caja, forma o vendedor: Q 50.00 netos.');
    expect(deLaCaja.filtros).toBe('Caja: Caja uno');
  });

  it('las anuladas se listan pero no suman, y lo de un combo sale sin descarga', async () => {
    const control = await reporte('ventas-de-control');
    expect(filas(control, 'ventas')).toHaveLength(5);
    expect(totales(control)).toMatchObject({ ventas: '4', total: '260.00' });
    const sinDescarga = await reporte('ventas-sin-descarga');
    expect(totales(sinDescarga)).toMatchObject({ lineas: '0' });
    expect(filas(await reporte('pedidos-sin-entregar'), 'pedidos')).toEqual([
      expect.objectContaining({ total: '100.00', pagado: '40.00' }),
    ]);
  });

  it('el cierre muestra el faltante y la continuidad no tiene huecos', async () => {
    const cierres = await reporte('cierres-de-caja');
    expect(filas(cierres, 'turnos')).toEqual([expect.objectContaining({ contado: '100.00', motivo: 'Falta dinero' })]);
    expect(Number(totales(cierres)['faltantes'])).toBeGreaterThan(0);
    const continuidad = await reporte('continuidad-de-numeracion');
    expect(filas(continuidad, 'numeraciones')).toContainEqual(
      expect.objectContaining({ prefijo: 'CV', emitidos: 5, anulados: 1, faltantes: 0 }),
    );
    expect(filas(continuidad, 'por-revisar')).toEqual([]);
  });

  it('marca el documento con fecha anterior a la de un número menor', async () => {
    await comoPropietario(
      `update cuentas_por_cobrar.ventas set fecha = fecha - 1 where empresa_id = $1 and numero = 2`,
      [e.cuenta.empresaId],
    );
    const continuidad = await reporte('continuidad-de-numeracion');
    expect(filas(continuidad, 'por-revisar')).toContainEqual(
      expect.objectContaining({ numero: 'CV-000002', fechaAnteriorAlPrevio: true }),
    );
  });

  it('el historial de funciones apagadas se lee de la auditoría', async () => {
    expect(filas(await reporte('funciones-apagadas'), 'ventanas')).toEqual([]);
  });
});

describe('permisos y marca PARCIAL', () => {
  it('la auditoría pide solo su permiso y sin ver todas las cajas sale PARCIAL', async () => {
    await dar(sinControlId, ['auditoria.ver']);
    const respuesta = await e.sinControl.get(`${REPORTES}/auditoria?${PERIODO}`);
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo.parcial).toBe(true);
    expect((await e.sinControl.get(`${REPORTES}/ventas-del-periodo?${PERIODO}`)).estado).toBe(403);
    expect((await e.sinControl.get(`${REPORTES}/auditoria/exportar?${PERIODO}`)).estado).toBe(403);
  });

  it('con solo ver los reportes no hay auditoría, detalle de control ni Excel', async () => {
    await dar(sinControlId, ['reportes-de-ventas.ver']);
    expect((await e.sinControl.get(`${REPORTES}/ventas-de-control?${PERIODO}`)).estado).toBe(403);
    const ventas = await e.sinControl.get(`${REPORTES}/ventas-del-periodo?${PERIODO}`);
    expect(ventas.cuerpo.parcial).toBe(true);
    expect((await e.sinControl.get(`${REPORTES}/ventas-del-periodo/exportar?${PERIODO}`)).estado).toBe(403);
  });
});

describe('cobrado sin caja ni banco y efectivo sin depositar', () => {
  it('suma el contado de la caja directa desde sus pagos y se exporta', async () => {
    const cuerpo = await reporte('cobrado-sin-caja-ni-banco');
    expect(cuerpo.contadoSinCaja).toMatchObject({ total: '50.00', anulado: '0.00', neto: '50.00', parcial: false });
    expect(cuerpo.cuadre).toMatchObject({ diferenciaPorRevisar: '0.00' });
    for (const nombre of ['cobrado-sin-caja-ni-banco', 'efectivo-sin-depositar']) {
      const excel = await e.dueno.get(`${REPORTES}/${nombre}/exportar?${PERIODO}`);
      expect(excel.estado, `${nombre}: ${JSON.stringify(excel.cuerpo)}`).toBe(200);
    }
  });
});
