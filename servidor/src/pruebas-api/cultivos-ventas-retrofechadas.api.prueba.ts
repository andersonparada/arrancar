/**
 * VCJ-8, puntos 15-6 y 30-e: una venta entregada el 20 de enero y registrada el 10 de febrero cuenta solo en enero, y
 * con enero cerrado en Inventarios no se registra.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { cerrarMes } from './soporte/escenario-de-cierres.js';
import { armarEscenarioDeLotes, type EscenarioDeLotes } from './soporte/escenario-de-lotes-vendidos.js';
import { RUTA_DE_REPORTES, type ReporteLeido } from './soporte/escenario-de-reportes-de-cultivos.js';
import { funciones } from './ventas-vcj8.soporte.js';
import { CAJAS, P, VENTAS, ventaDe } from './ventas-y-cobros.soporte.js';

vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-02-10T18:00:00Z') });
afterAll(() => vi.useRealTimers());

const ENTREGA = '2027-01-20';
const MESES_HASTA_ENERO = [
  ...Array.from({ length: 10 }, (_, i) => `2026-${String(i + 3).padStart(2, '0')}`),
  '2027-01',
];
const entorno = usarEntornoApi();
let x: EscenarioDeLotes;
let productoId: string;

beforeAll(async () => {
  x = await armarEscenarioDeLotes(entorno, 'Retrofechadas');
  const { cuenta, cajaId } = x.ventas;
  // La venta del escenario se arma con la fecha de hoy: se pasa a octubre para que no estorbe.
  await comoPropietario(
    `update cuentas_por_cobrar.ventas set fecha = '2026-10-05', fecha_de_entrega = '2026-10-05' where id = $1`,
    [x.ventaId],
  );
  await funciones(cuenta.empresaId, { control_de_existencias: true });
  const caja = await x.propietario.put(`${CAJAS}/${cajaId}`, {
    ...{ nombre: 'Caja uno', localidadId: null, bodegaId: x.bodegaId, activa: true },
  });
  expect(caja.estado, JSON.stringify(caja.cuerpo)).toBe(200);
  const producto = await x.propietario.post(`/api/${P}/productos`, {
    ...{ nombre: 'Maíz del lote', codigo: null, tipo: 'articulo', articuloId: x.maizId, descarga: null },
    ...{ precio: '5.00', categoriaDeVenta: null, conceptoDeIngresoId: null, claseFiscal: 'gravada' },
    ...{ activo: true, componentes: [] },
  });
  expect(producto.estado, JSON.stringify(producto.cuerpo)).toBe(201);
  productoId = producto.cuerpo.id as string;
});

const vender = () =>
  x.propietario.post(
    VENTAS,
    ventaDe(x.ventas, {
      lineas: [{ productoId, loteId: x.loteId, cantidad: '20' }],
      pagos: [{ medioId: x.ventas.medios.efectivo, monto: '100.00' }],
      fecha: ENTREGA,
      motivoDeRetrofecha: 'Se anotó en papel',
    }),
  );

const delMes = async (desde: string, hasta: string) => {
  const respuesta = await x.propietario.get(`${RUTA_DE_REPORTES}/rentabilidad?desde=${desde}&hasta=${hasta}`);
  const fila = (respuesta.cuerpo as ReporteLeido).filas.find((f) => f.ciclo === 'LOT-CIC');
  return { ingresos: fila?.ingresos ?? '0.00', costoVendido: fila?.costoVendido ?? '0.00' };
};

describe('una venta de enero registrada en febrero', () => {
  it('lleva la fecha de enero, se anota en febrero y en Cultivos cuenta solo en enero', async () => {
    const respuesta = await vender();
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);

    const [venta] = await comoPropietario<Record<string, string>>(
      `select fecha::text, fecha_de_entrega::text entrega, (entregada_en at time zone 'America/Guatemala')::date::text
          registrada from cuentas_por_cobrar.ventas where id = $1`,
      [respuesta.cuerpo.id],
    );
    expect(venta).toEqual({ fecha: ENTREGA, entrega: ENTREGA, registrada: '2027-02-10' });
    expect(await delMes('2027-01-01', '2027-01-31')).toEqual({ ingresos: '100.00', costoVendido: '8.00' });
    expect(await delMes('2027-02-01', '2027-02-28')).toEqual({ ingresos: '0.00', costoVendido: '0.00' });
  });

  it('si descarga existencias y enero está cerrado en Inventarios, se rechaza', async () => {
    // Los meses se cierran en orden, desde el primero con movimientos.
    for (const mes of MESES_HASTA_ENERO) {
      const cerrado = await cerrarMes(x.propietario, `${mes}-01`);
      expect(cerrado.estado, `${mes} ${JSON.stringify(cerrado.cuerpo)}`).toBeLessThan(300);
    }

    const respuesta = await vender();

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toContain('cerrad');
  });
});
