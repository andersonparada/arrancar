import { and, asc, eq, gt, gte, inArray, isNull, lte, ne, or, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ConsultasDelLibro } from '../../aplicacion/puertos/puertos-del-libro.js';
import { REGLAS_DE_CLIENTES_PRIVADOS } from '../../dominio/retenciones/reglas-de-retencion.js';
import type { DocumentoDelLibro } from '../../dominio/libro/documento-del-libro.js';
import { documentoCuentaEnReportes } from './documentos-en-reportes.js';
import { documentos } from './documentos.tablas.js';
import { facturasDeOtroMes } from './facturas-de-otro-mes.drizzle.js';
import { retencionesRecibidas } from './retenciones-recibidas.tablas.js';

const afectado = alias(documentos, 'afectado');

type Fila = {
  documento: typeof documentos.$inferSelect;
  afectada: { serie: string | null; numero: string; fecha: string } | null;
};

/** La factura que corrige una nota: la del libro (por su llave) o la del sistema anterior, que se escribió a mano. */
function facturaQueCorrige({ documento, afectada }: Fila): DocumentoDelLibro['documentoQueModifica'] {
  if (afectada) return afectada;
  if (documento.facturaAnteriorNumero === null || documento.facturaAnteriorFecha === null) return null;
  return {
    serie: documento.facturaAnteriorSerie,
    numero: documento.facturaAnteriorNumero,
    fecha: documento.facturaAnteriorFecha,
  };
}

function aDocumentoDelLibro(fila: Fila): DocumentoDelLibro {
  const { documento: d } = fila;
  return {
    id: d.id,
    tipo: d.tipo,
    tipoDte: d.tipoDte,
    fechaEmision: d.fechaEmision,
    serie: d.serie,
    numero: d.numero,
    nitDelReceptor: d.nitReceptor,
    nombreDelReceptor: d.nombreReceptor,
    regimenIvaDeLaEmpresa: d.regimenIvaDeLaEmpresa,
    estado: d.estado,
    causaDeAnulacion: d.causaDeAnulacion,
    total: aCentavos(d.total),
    gravadoBienes: aCentavos(d.gravadoBienes),
    gravadoServicios: aCentavos(d.gravadoServicios),
    exento: aCentavos(d.exento),
    exportacion: aCentavos(d.exportacion),
    iva: aCentavos(d.iva),
    otrosImpuestos: aCentavos(d.otrosImpuestos),
    documentoQueModifica: facturaQueCorrige(fila),
  };
}

/** Lo vendido sin IVA ni otros impuestos del documento, con la nota de crédito restando. */
const ventaSinIva = sql`case when ${documentos.tipo} = 'nota_de_credito' then -(${documentos.total} - ${documentos.iva} - ${documentos.otrosImpuestos}) else ${documentos.total} - ${documentos.iva} - ${documentos.otrosImpuestos} end`;

/** Lecturas del libro; RLS limita todo a la empresa de la transacción. */
export class ConsultasDelLibroDrizzle implements ConsultasDelLibro {
  facturasDeOtroMes(periodo: string) {
    return facturasDeOtroMes(periodo);
  }

  async documentosDelPeriodo(periodo: string): Promise<DocumentoDelLibro[]> {
    const filas = await transaccionEnCurso()
      .select({
        documento: documentos,
        afectada: { serie: afectado.serie, numero: afectado.numero, fecha: afectado.fechaEmision },
      })
      .from(documentos)
      .leftJoin(
        afectado,
        and(eq(afectado.id, documentos.documentoAfectadoId), eq(afectado.empresaId, documentos.empresaId)),
      )
      .where(
        and(
          eq(documentos.periodo, periodo),
          documentoCuentaEnReportes(),
          or(
            eq(documentos.estado, 'vigente'),
            inArray(documentos.causaDeAnulacion, ['fel_anulada_en_la_sat', 'rechazada_por_la_sat']),
          ),
        ),
      )
      .orderBy(asc(documentos.fechaEmision), asc(documentos.tipo), asc(documentos.serie), asc(documentos.numero));
    return filas.map(aDocumentoDelLibro);
  }

  async ventasDelAnioHasta(periodo: string): Promise<number> {
    const [fila] = await transaccionEnCurso()
      .select({ ventas: sql<string>`coalesce(sum(${ventaSinIva}), 0)` })
      .from(documentos)
      .where(
        and(
          gte(documentos.periodo, `${periodo.slice(0, 4)}-01-01`),
          lte(documentos.periodo, periodo),
          eq(documentos.estado, 'vigente'),
          documentoCuentaEnReportes(),
          ne(documentos.tipo, 'nota_de_abono'),
          ne(documentos.tipo, 'factura_especial_recibida'),
        ),
      );
    return aCentavos(fila?.ventas ?? '0');
  }

  async constanciasPorPedir(periodo: string): Promise<{ documentos: number; montoCentavos: number }> {
    const [fila] = await transaccionEnCurso()
      .select({
        documentos: sql<number>`count(distinct ${documentos.id})::int`,
        monto: sql<string>`coalesce(sum(${retencionesRecibidas.monto}), 0)`,
      })
      .from(retencionesRecibidas)
      .innerJoin(
        documentos,
        and(
          eq(documentos.id, retencionesRecibidas.documentoId),
          eq(documentos.empresaId, retencionesRecibidas.empresaId),
        ),
      )
      .where(
        and(
          eq(documentos.periodo, periodo),
          eq(retencionesRecibidas.estado, 'vigente'),
          isNull(retencionesRecibidas.constanciaId),
          gt(retencionesRecibidas.monto, '0'),
          inArray(retencionesRecibidas.regla, [...REGLAS_DE_CLIENTES_PRIVADOS]),
        ),
      );
    return { documentos: fila?.documentos ?? 0, montoCentavos: aCentavos(fila?.monto ?? '0') };
  }

  async retencionesDeIvaConConstancia(periodo: string): Promise<number> {
    const [fila] = await transaccionEnCurso()
      .select({ monto: sql<string>`coalesce(sum(${retencionesRecibidas.monto}), 0)` })
      .from(retencionesRecibidas)
      .where(
        and(
          eq(retencionesRecibidas.impuesto, 'iva'),
          eq(retencionesRecibidas.estado, 'vigente'),
          eq(retencionesRecibidas.periodoDeAplicacion, periodo),
          sql`${retencionesRecibidas.constanciaId} is not null`,
          ne(retencionesRecibidas.origen, 'factura_especial'),
        ),
      );
    return aCentavos(fila?.monto ?? '0');
  }
}
