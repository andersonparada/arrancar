/** Las facturas de venta (Libro de ventas) y las de compra (Libro de compras) de un mes. */
import { randomUUID } from 'node:crypto';
import { q } from '../comunes.js';
import type { CompraDelMes } from './datos.js';
import type { Libros } from './empresa.js';

export async function facturar(libros: Libros, fecha: string): Promise<void> {
  const { empresa, clientes, registra, conceptoDeIngresoId, cuentaBancariaId } = libros;
  const pequeno = empresa.clave === 'C';
  for (const [i, total] of empresa.ventas.entries()) {
    const liquidacion = empresa.deContado
      ? { clase: 'contado_banco', monto: q(total), cuentaBancariaId, referencia: `Venta del ${fecha}` }
      : { clase: 'por_cobrar_sin_cartera', monto: q(total) };
    await registra.post('/api/libro-de-ventas/documentos', {
      ...{ tipoDte: pequeno ? 'FPEQ' : 'FACT', clienteId: clientes[i]!.id, serie: 'EJEMPLO' },
      ...{ numero: `${fecha.slice(0, 7)}-${empresa.clave}${i + 1}`, autorizacionFel: randomUUID() },
      fechaEmision: fecha,
      lineas: [{ conceptoDeIngresoId, total: q(total), descripcion: 'Servicios del mes' }],
      liquidacion: [liquidacion],
    });
  }
}

export async function comprar(libros: Libros, compra: CompraDelMes, fecha: string): Promise<void> {
  const proveedor = libros.proveedores[compra.proveedor];
  await libros.registra.post('/api/libro-de-compras/documentos', {
    ...{ tipo: 'factura', tipoDte: 'FACT', proveedorId: proveedor.id, destino: 'cuentas-por-pagar' },
    ...{ nitEmisor: proveedor.nit, serie: 'EJEMPLO', numero: `${fecha.slice(0, 7)}-${compra.proveedor}` },
    ...{ autorizacionFel: randomUUID(), fechaEmision: fecha, fechaRecepcion: fecha },
    lineas: [
      {
        ...{ conceptoId: libros.gasto.get(compra.concepto), descripcion: compra.concepto },
        ...{ total: q(compra.total), esInventario: false },
      },
    ],
  });
}
