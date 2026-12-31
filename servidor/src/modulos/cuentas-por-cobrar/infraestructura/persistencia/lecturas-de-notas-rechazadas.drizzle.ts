import { asc, eq } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { documentos } from '../../../libro-de-ventas/infraestructura/persistencia/documentos.tablas.js';
import { lineasDeDocumento } from '../../../libro-de-ventas/infraestructura/persistencia/lineas-de-documento.tablas.js';
import type { LecturasDeNotasRechazadas, NotaEnElLibro } from '../../aplicacion/puertos/puertos-de-notas-rechazadas.js';
import { certificacionesFel as c } from './certificaciones-fel.tablas.js';

async function lineasDe(documentoId: string): Promise<NotaEnElLibro['lineas']> {
  const filas = await transaccionEnCurso()
    .select()
    .from(lineasDeDocumento)
    .where(eq(lineasDeDocumento.documentoId, documentoId))
    .orderBy(asc(lineasDeDocumento.orden));
  return filas.map(({ conceptoDeIngresoId, descripcion, total, claseFiscal }) => ({
    ...{ conceptoDeIngresoId, descripcion, claseFiscal },
    totalCentavos: aCentavos(total),
  }));
}

async function documentoDe(id: string) {
  const [fila] = await transaccionEnCurso().select().from(documentos).where(eq(documentos.id, id));
  return fila!;
}

export class LecturasDeNotasRechazadasDrizzle implements LecturasDeNotasRechazadas {
  async certificacionDe(solicitudId: string) {
    const [fila] = await transaccionEnCurso()
      .select({
        ...{ id: c.id, tipoDte: c.tipoDte, documentoDeLibroId: c.documentoDeLibroId },
        ...{ serie: c.serie, numero: c.numero },
      })
      .from(c)
      .where(eq(c.solicitudId, solicitudId));
    return fila?.documentoDeLibroId ? { ...fila, documentoDeLibroId: fila.documentoDeLibroId } : null;
  }

  async certificacion(id: string) {
    const [fila] = await transaccionEnCurso().select({ serie: c.serie, numero: c.numero }).from(c).where(eq(c.id, id));
    return fila ?? null;
  }

  async enElLibro(documentoId: string): Promise<NotaEnElLibro> {
    const nota = await documentoDe(documentoId);
    const factura = await documentoDe(nota.documentoAfectadoId!);
    return {
      ...{ id: nota.id, serie: nota.serie ?? '', numero: nota.numero, fechaEmision: nota.fechaEmision },
      ...{ totalCentavos: aCentavos(nota.total), clienteId: nota.clienteId! },
      receptor: {
        // La nota la certificó el sistema: su receptor es uno de los que el DTE admite.
        tipoDeIdentificacion: nota.tipoDeIdentificacion as NotaEnElLibro['receptor']['tipoDeIdentificacion'],
        nit: nota.nitReceptor,
        nombre: nota.nombreReceptor,
      },
      ...{ facturaId: factura.id, fechaDeLaFactura: factura.fechaEmision },
      lineas: await lineasDe(documentoId),
    };
  }
}
