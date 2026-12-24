/** Las ventas del mostrador (por la caja directa) y las facturas de servicio del Libro de ventas. */
import { randomUUID } from 'node:crypto';
import { SERVICIOS_AL_MES } from './datos.js';
import { q, type Tienda } from './tienda.js';
import type { VentaDelComercio } from './ventas-del-mes.js';

/** El motivo que lleva toda venta anotada después de su día (punto 3 del diseño). */
export const MOTIVO_DE_RETROFECHA = 'Venta anotada después, según el cuaderno del día';

export async function vender(tienda: Tienda, venta: VentaDelComercio): Promise<void> {
  const { actores, terceros, ventas } = tienda;
  const alCredito = venta.condicion === 'credito';
  await actores.dueno.post('/api/cuentas-por-cobrar/ventas', {
    cajaId: ventas.cajaDirectaId,
    formaId: ventas.formaId,
    claveDeIdempotencia: randomUUID(),
    clienteId: alCredito ? terceros.alCredito[venta.cliente] : null,
    condicion: venta.condicion,
    lineas: venta.lineas.map(({ codigo, cantidad }) => ({
      productoId: ventas.productos.get(codigo),
      cantidad: String(cantidad),
    })),
    pagos: alCredito ? [] : [{ medioId: ventas.efectivoId, monto: q(venta.total) }],
    motivoDeControl: 'pendiente_de_fel',
    fecha: venta.fecha,
    motivoDeRetrofecha: MOTIVO_DE_RETROFECHA,
  });
}

export async function facturarServicios(tienda: Tienda, fecha: string): Promise<void> {
  const mes = fecha.slice(0, 7);
  for (const [i, total] of SERVICIOS_AL_MES.entries()) {
    await tienda.actores.dueno.post('/api/libro-de-ventas/documentos', {
      tipo: 'factura',
      tipoDte: 'FACT',
      clienteId: tienda.terceros.deServicio[i],
      serie: 'EJEMPLO',
      numero: `${mes}-${i + 1}`,
      autorizacionFel: randomUUID(),
      fechaEmision: fecha,
      lineas: [{ conceptoDeIngresoId: tienda.conceptoDeServicioId, total: q(total) }],
    });
  }
}
