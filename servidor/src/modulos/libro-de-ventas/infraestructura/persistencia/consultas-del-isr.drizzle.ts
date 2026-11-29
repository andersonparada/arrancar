import { and, asc, eq, inArray, notInArray } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ConsultasDelIsr } from '../../aplicacion/puertos/puertos-del-isr.js';
import type { DocumentoParaElIsr, EstadoDeLaRetencionDeIsr } from '../../dominio/isr-mensual/clasificacion-del-isr.js';
import { documentoCuentaEnReportes } from './documentos-en-reportes.js';
import { documentos } from './documentos.tablas.js';
import { retencionesRecibidas } from './retenciones-recibidas.tablas.js';

const afectada = alias(documentos, 'afectada');

type Montos = Pick<typeof documentos.$inferSelect, 'gravadoBienes' | 'gravadoServicios' | 'exento' | 'exportacion'>;

/** La base sin IVA: lo gravado, lo exento y la exportación; no el IVA ni los otros impuestos que se cobran de paso. */
const baseSinIva = (m: Montos): number =>
  aCentavos(m.gravadoBienes) + aCentavos(m.gravadoServicios) + aCentavos(m.exento) + aCentavos(m.exportacion);

const signoDe = (tipo: string): 1 | -1 => (tipo === 'nota_de_credito' ? -1 : 1);

const columnasDeLaAfectada = {
  id: afectada.id,
  gravadoBienes: afectada.gravadoBienes,
  gravadoServicios: afectada.gravadoServicios,
  exento: afectada.exento,
  exportacion: afectada.exportacion,
};

type FilaDeIsr = {
  documento: typeof documentos.$inferSelect;
  afectada: (Montos & { id: string }) | null;
};

const aDocumentoParaElIsr = ({ documento: d, afectada: a }: FilaDeIsr): DocumentoParaElIsr => ({
  id: d.id,
  tipo: d.tipo,
  tipoDte: d.tipoDte,
  fecha: d.fechaEmision,
  serie: d.serie,
  numero: d.numero,
  nombre: d.nombreReceptor,
  base: signoDe(d.tipo) * baseSinIva(d),
  exentoDeIva: signoDe(d.tipo) * aCentavos(d.exento),
  afectada: a ? { id: a.id, base: baseSinIva(a) } : null,
});

/** Lecturas del ISR mensual; RLS limita todo a la empresa de la transacción. */
export class ConsultasDelIsrDrizzle implements ConsultasDelIsr {
  async documentosParaElIsr(periodo: string): Promise<DocumentoParaElIsr[]> {
    const filas = await transaccionEnCurso()
      .select({ documento: documentos, afectada: columnasDeLaAfectada })
      .from(documentos)
      .leftJoin(
        afectada,
        and(eq(afectada.id, documentos.documentoAfectadoId), eq(afectada.empresaId, documentos.empresaId)),
      )
      .where(
        and(
          eq(documentos.periodo, periodo),
          eq(documentos.estado, 'vigente'),
          documentoCuentaEnReportes(),
          notInArray(documentos.tipo, ['nota_de_abono', 'factura_especial_recibida']),
        ),
      )
      .orderBy(asc(documentos.fechaEmision), asc(documentos.tipo), asc(documentos.serie), asc(documentos.numero));
    return filas.map(aDocumentoParaElIsr);
  }

  async retencionesDeIsr(documentoIds: readonly string[]): Promise<Map<string, EstadoDeLaRetencionDeIsr>> {
    if (documentoIds.length === 0) return new Map();
    const filas = await transaccionEnCurso()
      .select({
        documentoId: retencionesRecibidas.documentoId,
        constanciaId: retencionesRecibidas.constanciaId,
        origen: retencionesRecibidas.origen,
      })
      .from(retencionesRecibidas)
      .where(
        and(
          eq(retencionesRecibidas.regla, 'isr_opcional_simplificado'),
          eq(retencionesRecibidas.estado, 'vigente'),
          inArray(retencionesRecibidas.documentoId, [...documentoIds]),
        ),
      );
    const estados = new Map<string, EstadoDeLaRetencionDeIsr>();
    for (const fila of filas) {
      const estado = fila.constanciaId ? 'con_constancia' : fila.origen === 'informada' ? 'informada' : 'esperada';
      if (fila.documentoId) estados.set(fila.documentoId, estado);
    }
    return estados;
  }
}
