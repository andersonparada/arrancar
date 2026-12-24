import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { DocumentoNuevo } from '../../aplicacion/puertos/puertos-de-documentos.js';
import type { DocumentoPorCobrar } from '../../dominio/documento-por-cobrar.js';
import type { documentosDeCartera } from './documentos-de-cartera.tablas.js';

type Fila = typeof documentosDeCartera.$inferSelect & { reciboDeOrigen?: string | null };
type FilaNueva = Omit<typeof documentosDeCartera.$inferInsert, 'empresaId'>;

/** Convierte entre la fila de `documentos` y el documento del dominio (el dinero en centavos enteros). */
export const mapeadorDeDocumentoPorCobrar = {
  aDominio(fila: Fila): DocumentoPorCobrar {
    return {
      id: fila.id,
      origen: fila.origen,
      documentoId: fila.documentoId,
      clase: fila.clase,
      tipo: fila.tipo,
      clienteId: fila.clienteId,
      serie: fila.serie,
      numero: fila.numero,
      documentoAfectadoId: fila.documentoAfectadoId,
      fechaEmision: fila.fechaEmision,
      ingresadoEl: fila.ingresadoEl,
      vencimiento: fila.vencimiento,
      totalCentavos: aCentavos(fila.total),
      contrasenaDelCliente: fila.contrasenaDelCliente,
      fechaDeContrasena: fila.fechaDeContrasena,
      fechaProbableDePago: fila.fechaProbableDePago,
      estado: fila.estado,
      devolucionDeSaldoId: fila.devolucionDeSaldoId,
      reciboDeOrigen: fila.reciboDeOrigen ?? null,
    };
  },

  aFila(nuevo: DocumentoNuevo): FilaNueva {
    const { totalCentavos, ...resto } = nuevo;
    return { ...resto, origen: nuevo.origen ?? 'libro_de_ventas', total: deCentavos(totalCentavos) };
  },
};
