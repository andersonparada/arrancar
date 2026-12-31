import { and, eq, inArray, isNotNull } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { VentasConCertificadorLeidas } from '../../aplicacion/puertos/puertos-de-factura-electronica.js';
import type { VentaConCertificadorLeida } from '../../dominio/factura-electronica.js';
import { certificacionesFel } from './certificaciones-fel.tablas.js';
import { cierresSinFactura } from './cierres-sin-factura.tablas.js';
import { notasDeVenta } from './notas-de-venta.tablas.js';
import { tramitesFel } from './tramites-fel.tablas.js';
import { ventas } from './ventas.tablas.js';

async function laFila(ventaId: string) {
  const [fila] = await transaccionEnCurso()
    .select({
      estado: ventas.estado,
      estadoFiscal: ventas.estadoFiscal,
      fechaDeEntrega: ventas.fechaDeEntrega,
      vendidaPor: ventas.vendidaPor,
      clase: ventas.claseDeReceptor,
      identificacion: ventas.nitReceptor,
      nombre: ventas.nombreDelReceptor,
      rechazada: certificacionesFel.estadoSat,
      cierreId: cierresSinFactura.id,
    })
    .from(ventas)
    .leftJoin(certificacionesFel, eq(certificacionesFel.id, ventas.certificacionId))
    .leftJoin(cierresSinFactura, eq(cierresSinFactura.ventaId, ventas.id))
    // Solo una venta con certificador tiene receptor.
    .where(and(eq(ventas.id, ventaId), isNotNull(ventas.claseDeReceptor)));
  return fila;
}

export class VentasConCertificadorLeidasDrizzle implements VentasConCertificadorLeidas {
  async leer(ventaId: string): Promise<VentaConCertificadorLeida | null> {
    const fila = await laFila(ventaId);
    // La sustituida por fuera quedó como una factura hecha en otro sistema.
    if (!fila || fila.estadoFiscal === 'transcrito') return null;
    const { clase, identificacion, nombre, rechazada, cierreId, ...venta } = fila;
    return {
      ...venta,
      ...(rechazada === 'rechazado' && { rechazadaPorLaSat: true }),
      ...(cierreId && { cerradaSinFactura: true }),
      receptor: { clase: clase!, identificacion: identificacion!, nombre: nombre! },
    };
  }

  /** Para la bandeja: las que quien mira ve (cada caja, las suyas), por el número con que las conoce. */
  async referencias(ventaIds: string[]): Promise<{ documentoId: string; referencia: string }[]> {
    const filas = await transaccionEnCurso()
      .select({ id: ventas.id, numero: ventas.numero, anio: ventas.anioDeNumero })
      .from(ventas)
      .where(inArray(ventas.id, ventaIds));
    // El año 0 es la numeración corrida: no se nombra.
    return filas.map(({ id, numero, anio }) => ({
      documentoId: id,
      referencia: `Venta ${numero}${anio ? `/${anio}` : ''}`,
    }));
  }

  /** La bandeja nombra la nota por la venta de la que se devuelve. */
  async referenciasDeNotas(tramiteIds: string[]): Promise<{ documentoId: string; referencia: string }[]> {
    const filas = await transaccionEnCurso()
      .select({ id: tramitesFel.id, ventaId: tramitesFel.ventaId })
      .from(tramitesFel)
      .where(inArray(tramitesFel.id, tramiteIds));
    const deVentas = await this.referencias(filas.map((fila) => fila.ventaId));
    return filas.flatMap(({ id, ventaId }) => {
      const venta = deVentas.find((una) => una.documentoId === ventaId);
      return venta ? [{ documentoId: id, referencia: `Nota de crédito de la ${venta.referencia.toLowerCase()}` }] : [];
    });
  }

  /** La bandeja nombra la nota de débito o la rebaja por su venta. */
  async referenciasDeNotasDeVenta(notaIds: string[]): Promise<{ documentoId: string; referencia: string }[]> {
    const filas = await transaccionEnCurso()
      .select({ id: notasDeVenta.id, ventaId: notasDeVenta.ventaId, clase: notasDeVenta.clase })
      .from(notasDeVenta)
      .where(inArray(notasDeVenta.id, notaIds));
    const deVentas = await this.referencias(filas.map((fila) => fila.ventaId));
    return filas.flatMap(({ id, ventaId, clase }) => {
      const venta = deVentas.find((una) => una.documentoId === ventaId);
      const nombre = clase === 'debito' ? 'Nota de débito' : 'Rebaja';
      return venta ? [{ documentoId: id, referencia: `${nombre} de la ${venta.referencia.toLowerCase()}` }] : [];
    });
  }
}
