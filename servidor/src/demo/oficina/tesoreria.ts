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
  /** De quién es el dinero. */
  terceroId?: string;
}

export async function nota(libros: Libros, { concepto, fecha, monto, referencia, ...resto }: Nota) {
  const { tipo = 'debito', terceroId } = resto;
  await libros.registra.post('/api/bancos/notas', {
    ...{ cuentaBancariaId: libros.cuentaBancariaId, tipo, fecha, monto: q(monto), referencia },
    ...{ beneficiario: null, observaciones: null, conceptoId: libros.bancos.get(concepto) },
    ...(terceroId ? { terceroId } : {}),
  });
}

/** Un cobro por cliente, diciendo de quién es: así Clientes queda por persona en el auxiliar. */
export async function cobrar(libros: Libros, concepto: string, fecha: string): Promise<void> {
  for (const [i, monto] of libros.empresa.ventas.entries()) {
    const { nombre, terceroId } = libros.clientes[i]!;
    await nota(libros, { concepto, fecha, monto, referencia: `Cobro a ${nombre}`, tipo: 'credito', terceroId });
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
