import { eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CierreSinFactura, CierresSinFactura } from '../../aplicacion/puertos/puertos-de-cierres.js';
import { cierresSinFactura } from './cierres-sin-factura.tablas.js';
import { ventas } from './ventas.tablas.js';

export class CierresSinFacturaDrizzle implements CierresSinFactura {
  async registrar(cierre: CierreSinFactura): Promise<string> {
    const [fila] = await transaccionEnCurso()
      .insert(cierresSinFactura)
      .values(cierre)
      .returning({ id: cierresSinFactura.id });
    return fila!.id;
  }

  /** Por la venta: cada caja solo alcanza las suyas. */
  async constanciaDe(ventaId: string): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ archivoId: cierresSinFactura.constanciaArchivoId })
      .from(cierresSinFactura)
      .innerJoin(ventas, eq(ventas.id, cierresSinFactura.ventaId))
      .where(eq(cierresSinFactura.ventaId, ventaId));
    return fila?.archivoId ?? null;
  }
}
