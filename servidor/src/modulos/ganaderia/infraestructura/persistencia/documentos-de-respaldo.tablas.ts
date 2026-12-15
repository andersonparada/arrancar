import { date, text, uuid } from 'drizzle-orm/pg-core';
import { politicaPorPadreConAlcance } from '../../../core/base-datos/alcance.js';
import { archivos } from '../../../core/archivos/infraestructura/persistencia/archivos.tablas.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import type { ClaseDeDocumento } from '../../dominio/tipos-de-salida.js';
import { indicesDeDocumento, llavesDeDocumento, reglasDeDocumento } from './documentos-de-respaldo.restricciones.js';
import { esquemaGanaderia } from './esquema.tablas.js';

/**
 * Los papeles que respaldan una baja, una compra, una venta o un traslado (`diseno-ganaderia.md` §5.18): el acta
 * notarial de una muerte, la certificación de una denuncia, la guía de movilización. Cada documento es de **exactamente
 * un** dueño. El archivo (PDF o foto, GAN-AR) es de `core.archivos` con dueño `ganaderia.documentos`; el documento registra
 * además qué papel es, su número, su fecha y quién lo emitió. Se ve y se escribe con la finca del dueño (políticas de padre
 * opcionales, restrictivas).
 */
export const documentosDeRespaldo = esquemaGanaderia.table(
  'documentos_de_respaldo',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    clase: text().$type<ClaseDeDocumento>().notNull(),
    numero: text().notNull(),
    fecha: date().notNull(),
    emitidoPor: text().notNull(),
    archivoId: uuid().references(() => archivos.id),
    bajaId: uuid(),
    compraId: uuid(),
    ventaId: uuid(),
    trasladoId: uuid(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...llavesDeDocumento(t),
    ...reglasDeDocumento(t),
    ...indicesDeDocumento(t),
    politicaPorEmpresa(),
    ...['baja_id', 'compra_id', 'venta_id', 'traslado_id'].map((columna) =>
      politicaPorPadreConAlcance({
        padre: `ganaderia.${columna.replace('_id', '')}s`,
        hija: 'documentos_de_respaldo',
        columna,
        opcional: true,
      }),
    ),
  ],
);
