/** Lo que entra y sale del banco: cobros, pagos a proveedores e impuestos. */
import { q } from '../comunes.js';
import { pagarAlProveedor } from '../proveedores.js';
import type { Libros } from './empresa.js';

export interface Nota {
  concepto: string;
  fecha: string;
  monto: number;
  referencia: string;
  tipo?: 'credito' | 'debito';
}

export async function nota(libros: Libros, { concepto, fecha, monto, referencia, tipo = 'debito' }: Nota) {
  await libros.registra.post('/api/bancos/notas', {
    ...{ cuentaBancariaId: libros.cuentaBancariaId, tipo, fecha, monto: q(monto), referencia },
    ...{ beneficiario: null, observaciones: null, conceptoId: libros.bancos.get(concepto) },
  });
}

/** Un cobro por cliente: el concepto lo lleva a Clientes, pero la nota de Bancos no dice de quién es. */
export async function cobrar(libros: Libros, concepto: string, fecha: string): Promise<void> {
  for (const [i, monto] of libros.empresa.ventas.entries()) {
    const referencia = `Cobro a ${libros.clientes[i]!.nombre}`;
    await nota(libros, { concepto, fecha, monto, referencia, tipo: 'credito' });
  }
}

/** Todo lo emitido hasta `hasta`, proveedor por proveedor; quien autoriza no es quien ingresó la factura. */
export async function pagar(libros: Libros, { fecha, hasta }: { fecha: string; hasta: string }): Promise<void> {
  const { registra, contadora, cuentaBancariaId } = libros;
  for (const { proveedor } of libros.empresa.compras) {
    const proveedorId = libros.proveedores[proveedor].id;
    const pago = { proveedorId, cuentaBancariaId, fecha, hasta, autorizador: contadora };
    await pagarAlProveedor(registra, pago);
  }
}
