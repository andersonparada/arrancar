import { and, eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  RepositorioBajas,
  RepositorioCompras,
  RepositorioVentas,
} from '../../aplicacion/puertos/repositorio-de-salidas.js';
import type { Baja, BajaId } from '../../dominio/baja.js';
import type { Compra, CompraId } from '../../dominio/compra.js';
import type { ModuloDeDocumentoDeVenta } from '../../dominio/tipos-de-salida.js';
import type { Venta, VentaId } from '../../dominio/venta.js';
import { bajas } from './bajas.tablas.js';
import { compras } from './compras.tablas.js';
import { mapeadorDeBaja, mapeadorDeCompra, mapeadorDeVenta } from './salidas.mapeadores.js';
import { ventas } from './ventas.tablas.js';

/**
 * Las tablas tienen seguridad por empresa y por finca (RLS). La aplicación nunca borra una compra, una venta ni una
 * baja: solo cambia las columnas de su anulación (y, en la venta, las de su documento ligado).
 */
export class RepositorioComprasDrizzle implements RepositorioCompras {
  async buscar(id: CompraId): Promise<Compra | null> {
    const [fila] = await transaccionEnCurso().select().from(compras).where(eq(compras.id, id.valor));
    return fila ? mapeadorDeCompra.aEntidad(fila) : null;
  }

  async agregar(compra: Compra): Promise<void> {
    await transaccionEnCurso().insert(compras).values(mapeadorDeCompra.aFila(compra));
  }

  async guardar(compra: Compra): Promise<void> {
    const { id, estado, anuladoEn, anuladoPor, motivoDeAnulacion } = compra.instantanea();
    await transaccionEnCurso()
      .update(compras)
      .set({ estado, anuladoEn, anuladoPor, motivoDeAnulacion })
      .where(eq(compras.id, id.valor));
  }
}

export class RepositorioVentasDrizzle implements RepositorioVentas {
  async buscar(id: VentaId): Promise<Venta | null> {
    const [fila] = await transaccionEnCurso().select().from(ventas).where(eq(ventas.id, id.valor));
    return fila ? mapeadorDeVenta.aEntidad(fila) : null;
  }

  async agregar(venta: Venta): Promise<void> {
    await transaccionEnCurso().insert(ventas).values(mapeadorDeVenta.aFila(venta));
  }

  async guardar(venta: Venta): Promise<void> {
    const { id, estado, anuladoEn, anuladoPor, motivoDeAnulacion, ...documento } = venta.instantanea();
    const { moduloDelDocumento, documentoDeVentaId, facturaDelDocumentoId, ...marcas } = documento;
    const { ligadaEn, ligadaPor, documentoAnulado, documentoAnuladoEn } = marcas;
    await transaccionEnCurso()
      .update(ventas)
      .set({
        estado,
        anuladoEn,
        anuladoPor,
        motivoDeAnulacion,
        moduloDelDocumento,
        documentoDeVentaId,
        facturaDelDocumentoId,
        ligadaEn,
        ligadaPor,
        documentoAnulado,
        documentoAnuladoEn,
      })
      .where(eq(ventas.id, id.valor));
  }

  async buscarPorDocumento(modulo: ModuloDeDocumentoDeVenta, documentoId: string): Promise<Venta | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(ventas)
      .where(
        and(
          eq(ventas.moduloDelDocumento, modulo),
          eq(ventas.documentoDeVentaId, documentoId),
          eq(ventas.estado, 'vigente'),
        ),
      );
    return fila ? mapeadorDeVenta.aEntidad(fila) : null;
  }

  async buscarPorFactura(facturaId: string): Promise<Venta | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(ventas)
      .where(and(eq(ventas.facturaDelDocumentoId, facturaId), eq(ventas.estado, 'vigente')));
    return fila ? mapeadorDeVenta.aEntidad(fila) : null;
  }

  async facturasLigadas(): Promise<string[]> {
    const filas = await transaccionEnCurso()
      .select({ id: ventas.facturaDelDocumentoId })
      .from(ventas)
      .where(eq(ventas.estado, 'vigente'));
    return filas.flatMap(({ id }) => id ?? []);
  }

  async documentosLigados(modulo: ModuloDeDocumentoDeVenta): Promise<string[]> {
    const filas = await transaccionEnCurso()
      .select({ id: ventas.documentoDeVentaId })
      .from(ventas)
      .where(and(eq(ventas.moduloDelDocumento, modulo), eq(ventas.estado, 'vigente')));
    return filas.flatMap(({ id }) => id ?? []);
  }
}

export class RepositorioBajasDrizzle implements RepositorioBajas {
  async buscar(id: BajaId): Promise<Baja | null> {
    const [fila] = await transaccionEnCurso().select().from(bajas).where(eq(bajas.id, id.valor));
    return fila ? mapeadorDeBaja.aEntidad(fila) : null;
  }

  async agregar(baja: Baja): Promise<void> {
    await transaccionEnCurso().insert(bajas).values(mapeadorDeBaja.aFila(baja));
  }

  async guardar(baja: Baja): Promise<void> {
    const { id, estado, anuladoEn, anuladoPor, motivoDeAnulacion } = baja.instantanea();
    await transaccionEnCurso()
      .update(bajas)
      .set({ estado, anuladoEn, anuladoPor, motivoDeAnulacion })
      .where(eq(bajas.id, id.valor));
  }

  async vigentesDeLaVenta(ventaId: string): Promise<Baja[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(bajas)
      .where(and(eq(bajas.ventaId, ventaId), eq(bajas.estado, 'vigente')));
    return filas.map((fila) => mapeadorDeBaja.aEntidad(fila));
  }
}
