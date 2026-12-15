import { and, asc, eq } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { DocumentoDeRespaldoDto } from '../../aplicacion/dto/documento-de-respaldo.dto.js';
import type { DocumentosDeRespaldo } from '../../aplicacion/puertos/consultas-de-salidas.js';
import type { DuenoDeDocumento } from '../../dominio/documento-de-respaldo.js';
import { bajas } from './bajas.tablas.js';
import { compras } from './compras.tablas.js';
import { documentosDeRespaldo as tabla } from './documentos-de-respaldo.tablas.js';
import { traslados } from './traslados.tablas.js';
import { ventas } from './ventas.tablas.js';

const columnas = {
  id: tabla.id,
  clase: tabla.clase,
  numero: tabla.numero,
  fecha: tabla.fecha,
  emitidoPor: tabla.emitidoPor,
  archivoId: tabla.archivoId,
};

const COLUMNA_DEL_DUENO = {
  baja: tabla.bajaId,
  compra: tabla.compraId,
  venta: tabla.ventaId,
  traslado: tabla.trasladoId,
} as const;

const TABLA_DEL_DUENO = { baja: bajas, compra: compras, venta: ventas, traslado: traslados } as const;

function dueno({ bajaId, compraId, ventaId, trasladoId }: Record<string, string | null>): DuenoDeDocumento {
  if (bajaId) return { tipo: 'baja', id: bajaId };
  if (compraId) return { tipo: 'compra', id: compraId };
  if (ventaId) return { tipo: 'venta', id: ventaId };
  return { tipo: 'traslado', id: trasladoId as string };
}

/** Los documentos de respaldo de bajas, compras, ventas y traslados; la RLS los limita a las fincas que el operador ve. */
export class DocumentosDeRespaldoDrizzle implements DocumentosDeRespaldo {
  async existeElDueno({ tipo, id }: DuenoDeDocumento): Promise<boolean> {
    const origen = TABLA_DEL_DUENO[tipo];
    const filas = await transaccionEnCurso().select({ id: origen.id }).from(origen).where(eq(origen.id, id));
    return filas.length > 0;
  }

  delDueno({ tipo, id }: DuenoDeDocumento): Promise<DocumentoDeRespaldoDto[]> {
    return transaccionEnCurso()
      .select(columnas)
      .from(tabla)
      .where(eq(COLUMNA_DEL_DUENO[tipo], id))
      .orderBy(asc(tabla.fecha), asc(tabla.creadoEn));
  }

  async buscar(documentoId: string, bloqueando = false) {
    const consulta = transaccionEnCurso()
      .select({
        ...columnas,
        bajaId: tabla.bajaId,
        compraId: tabla.compraId,
        ventaId: tabla.ventaId,
        trasladoId: tabla.trasladoId,
      })
      .from(tabla)
      .where(eq(tabla.id, documentoId));
    const [fila] = await (bloqueando ? consulta.for('update') : consulta);
    if (!fila) return null;
    const { bajaId, compraId, ventaId, trasladoId, ...documento } = fila;
    return { documento, dueno: dueno({ bajaId, compraId, ventaId, trasladoId }) };
  }

  async agregar(
    { tipo, id }: DuenoDeDocumento,
    datos: Omit<DocumentoDeRespaldoDto, 'id' | 'archivoId'>,
  ): Promise<DocumentoDeRespaldoDto> {
    const [fila] = await transaccionEnCurso()
      .insert(tabla)
      .values({ ...datos, empresaId: deLaTransaccion.empresa(), [`${tipo}Id`]: id })
      .returning(columnas);
    return fila as DocumentoDeRespaldoDto;
  }

  async ponerArchivo(documentoId: string, archivoId: string): Promise<void> {
    await transaccionEnCurso().update(tabla).set({ archivoId }).where(eq(tabla.id, documentoId));
  }

  async quitar(documentoId: string): Promise<void> {
    await transaccionEnCurso()
      .delete(tabla)
      .where(and(eq(tabla.id, documentoId)));
  }
}
