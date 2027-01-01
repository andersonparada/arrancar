/**
 * D3, pequeño contribuyente: el reporte muestra la diferencia de la factura del día con las ventas de hoy, con
 * Contabilidad apagada.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { anularDevolucion, devolver, pedidoDeDevolucion } from './ventas-con-devolucion.soporte.js';
import { prepararFacturaDelDia, type EscenarioDelDia } from './ventas-del-dia.soporte.js';

const entorno = usarEntornoApi();
const REPORTE = '/api/cuentas-por-cobrar/reportes/ventas-pendientes-de-factura';
let e: EscenarioDelDia;
let devolucion: { id: string; total: string };

interface Reporte {
  secciones: { clave: string; filas: Record<string, string>[] }[];
}

const filas = async (clave: string) => {
  const respuesta = await e.cuenta.propietario.get(`${REPORTE}?hasta=${HOY}`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return (respuesta.cuerpo as Reporte).secciones.find((seccion) => seccion.clave === clave)?.filas ?? [];
};

beforeAll(async () => {
  e = await prepararFacturaDelDia(entorno, 'pendientesdeldia');
  for (const permiso of ['devolver', 'anular-devolucion']) {
    await comoPropietario(
      `insert into core.usuario_permisos (cuenta_id, usuario_id, permiso)
       select $1, id, $3 from core.usuarios where usuario = $2`,
      [e.cuenta.cuentaId, e.usuarioDelEncargado, `cuentas-por-cobrar.ventas.${permiso}`],
    );
  }
  const venta = await e.venta('10.00', {}, '4');
  const factura = await e.factura('40.00', { ventas: [venta] });
  expect(factura.estado, JSON.stringify(factura.cuerpo)).toBe(201);
  await e.venta('25.00');
  const respuesta = await devolver(
    e,
    venta.id,
    pedidoDeDevolucion([{ lineaId: venta.lineas[0]!.id, cantidad: '2' }], {
      ...{ medioId: e.medios.efectivo, recibidoPor: 'Juan Pérez', quien: e.dueno },
    }),
  );
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  devolucion = respuesta.cuerpo as { id: string; total: string };
});

describe('ventas pendientes de factura del pequeño contribuyente', () => {
  it('muestra lo devuelto después de la factura del día y lo vendido en el mes', async () => {
    expect(await filas('ventasDePequeno')).toMatchObject([{ pendiente: '25.00', estado: 'Sin factura' }]);
    expect(await filas('facturasDelDia')).toMatchObject([
      {
        ...{ total: '40.00', ligado: '40.00', devuelto: '20.00', hoy: '20.00' },
        ...{ diferencia: 'Facturó Q20.00 de más', motivo: 'Devolución después de la factura' },
      },
    ]);
    expect((await filas('resumen')).map(({ monto }) => monto)).toEqual([
      ...['40.00', '-20.00', '0.00', '25.00', '45.00'],
    ]);
  });

  it('al anular la devolución la diferencia desaparece', async () => {
    const anulada = await anularDevolucion(e, devolucion, { quien: e.dueno });
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);

    expect(await filas('facturasDelDia')).toEqual([]);
  });
});
