import { and, eq, gt } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { RECURSO_DE_DOCUMENTOS_DE_COMPRA } from '../../dominio/hechos/reglas/libro-de-compras-registrado.js';
import { hechos } from './hechos.tablas.js';
import { partidas } from './partidas.tablas.js';

/** Las compras cuya partida de alta se reversó con fecha posterior al corte: al corte todavía estaban en el mayor. */
export async function comprasReversadasDespues(corte: string): Promise<string[]> {
  const reversas = alias(partidas, 'reversas');
  const filas = await transaccionEnCurso()
    .select({ documentoId: partidas.origenDocumentoId })
    .from(partidas)
    .innerJoin(hechos, and(eq(hechos.empresaId, partidas.empresaId), eq(hechos.eventoId, partidas.hechoEventoId)))
    .innerJoin(reversas, eq(reversas.reversaDeId, partidas.id))
    .where(
      and(
        eq(partidas.origenModulo, RECURSO_DE_DOCUMENTOS_DE_COMPRA),
        eq(hechos.nombre, 'libro-de-compras.documento_registrado'),
        eq(reversas.estado, 'contabilizada'),
        gt(reversas.fecha, corte),
      ),
    );
  return filas.flatMap(({ documentoId }) => documentoId ?? []);
}
