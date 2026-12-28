import { areteONombre } from './arete-o-nombre.js';
import { and, count, desc, eq, gte, lte, sql } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CompraDto, FiltroDeCompras, LineaDeCompraDto } from '../../aplicacion/dto/compra.dto.js';
import type { ConsultasCompras, FichaDeCompraSinDocumentos } from '../../aplicacion/puertos/consultas-de-salidas.js';
import { animales } from './animales.tablas.js';
import { compras, lineasDeCompras } from './compras.tablas.js';
import { lotes } from './lotes.tablas.js';
import { movimientosDeLote } from './movimientos-de-lote.tablas.js';

const columnas = {
  id: compras.id,
  numero: compras.numero,
  anioDeNumero: compras.anioDeNumero,
  fecha: compras.fecha,
  localidadId: compras.localidadId,
  proveedorId: compras.proveedorId,
  proveedor: compras.proveedor,
  cabezas: compras.cabezas,
  pesoTotalKg: compras.pesoTotalKg,
  precioTotal: compras.precioTotal,
  moneda: compras.moneda,
  precioIncluyeIva: compras.precioIncluyeIva,
  guiaDeMovilizacion: compras.guiaDeMovilizacion,
  fechaDeLaGuia: compras.fechaDeLaGuia,
  estado: compras.estado,
  anuladoEn: compras.anuladoEn,
  motivoDeAnulacion: compras.motivoDeAnulacion,
  observaciones: compras.observaciones,
  porLotes: sql<boolean>`exists (
    select 1 from ganaderia.movimientos_de_lote m where m.compra_id = ganaderia.compras.id)`,
};

const sinLineaDelLibro = sql`not exists (
  select 1 from ganaderia.lineas_de_compras l where l.compra_id = ganaderia.compras.id)`;

type Fila = Omit<CompraDto, 'anuladoEn' | 'lineasDelLibro'> & { anuladoEn: Date | null };

const aDto = ({ anuladoEn, ...resto }: Fila, lineasDelLibro: number): CompraDto => ({
  ...resto,
  anuladoEn: anuladoEn?.toISOString() ?? null,
  lineasDelLibro,
});

const condiciones = ({ localidadId, estado, desde, hasta, proveedorId, sinFactura }: FiltroDeCompras) =>
  and(
    localidadId ? eq(compras.localidadId, localidadId) : undefined,
    estado ? eq(compras.estado, estado) : undefined,
    desde ? gte(compras.fecha, desde) : undefined,
    hasta ? lte(compras.fecha, hasta) : undefined,
    proveedorId ? eq(compras.proveedorId, proveedorId) : undefined,
    sinFactura ? sinLineaDelLibro : undefined,
  );

/** Lee las compras que la RLS deja ver (empresa y fincas del operador). */
export class ConsultasComprasDrizzle implements ConsultasCompras {
  async listar(filtro: FiltroDeCompras): Promise<CompraDto[]> {
    const filas = await transaccionEnCurso()
      .select(columnas)
      .from(compras)
      .where(condiciones(filtro))
      .orderBy(desc(compras.fecha), desc(compras.anioDeNumero), desc(compras.numero))
      .limit(filtro.limite ?? 500);
    if (filtro.sinFactura) return filas.map((fila) => aDto(fila, 0));
    const resultado: CompraDto[] = [];
    for (const fila of filas) resultado.push(aDto(fila, await this.contarLineas(fila.id)));
    return resultado;
  }

  async ficha(compraId: string): Promise<FichaDeCompraSinDocumentos> {
    const [fila] = await transaccionEnCurso().select(columnas).from(compras).where(eq(compras.id, compraId));
    if (!fila) throw new RecursoNoEncontrado('La compra');
    const lineas = await this.lineas(compraId);
    const delHato = await transaccionEnCurso()
      .select({
        id: animales.id,
        arete: areteONombre(animales),
        categoria: animales.categoria,
        estado: animales.estado,
      })
      .from(animales)
      .where(eq(animales.compraId, compraId))
      .orderBy(animales.arete);
    return { ...aDto(fila, lineas.length), animales: delHato, lineas, lineasDeLote: await this.cabezas(compraId) };
  }

  /** Las cabezas que entraron a lotes con la compra, también las de una compra anulada. */
  private cabezas(compraId: string) {
    return transaccionEnCurso()
      .select({
        loteId: movimientosDeLote.loteId,
        loteCodigo: lotes.codigo,
        categoria: movimientosDeLote.categoria,
        cabezas: movimientosDeLote.cabezas,
        pesoTotalKg: movimientosDeLote.pesoTotalKg,
      })
      .from(movimientosDeLote)
      .innerJoin(lotes, eq(lotes.id, movimientosDeLote.loteId))
      .where(eq(movimientosDeLote.compraId, compraId))
      .orderBy(lotes.codigo, movimientosDeLote.categoria);
  }

  lineas(compraId: string): Promise<LineaDeCompraDto[]> {
    return transaccionEnCurso()
      .select({
        id: lineasDeCompras.id,
        lineaDeDocumentoId: lineasDeCompras.lineaDeDocumentoId,
        documentoDeCompraId: lineasDeCompras.documentoDeCompraId,
      })
      .from(lineasDeCompras)
      .where(eq(lineasDeCompras.compraId, compraId));
  }

  async animalesDeLaCompra(compraId: string): Promise<string[]> {
    const filas = await transaccionEnCurso()
      .select({ id: animales.id })
      .from(animales)
      .where(eq(animales.compraId, compraId));
    return filas.map((f) => f.id);
  }

  async compraDelAnimal(animalId: string): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ compraId: animales.compraId })
      .from(animales)
      .where(eq(animales.id, animalId));
    return fila?.compraId ?? null;
  }

  private async contarLineas(compraId: string): Promise<number> {
    const [fila] = await transaccionEnCurso()
      .select({ total: count() })
      .from(lineasDeCompras)
      .where(eq(lineasDeCompras.compraId, compraId));
    return fila?.total ?? 0;
  }
}
