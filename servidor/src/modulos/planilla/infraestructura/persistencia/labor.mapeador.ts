import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import { FormaDeLabor } from '../../dominio/forma-de-labor.js';
import { Labor } from '../../dominio/labor.js';
import type { formasDeLabor, labores } from './labores.tablas.js';

export const laborDe = ({ creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...fila }: typeof labores.$inferSelect) =>
  Labor.reconstruir({
    ...fila,
    id: Identificador.desde(fila.id),
    empresaId: Identificador.desde(fila.empresaId),
  });

export const formaDe = ({
  creadoEn,
  actualizadoEn,
  creadoPor,
  actualizadoPor,
  ...fila
}: typeof formasDeLabor.$inferSelect) =>
  FormaDeLabor.reconstruir({
    ...fila,
    id: Identificador.desde(fila.id),
    empresaId: Identificador.desde(fila.empresaId),
    laborId: Identificador.desde(fila.laborId),
  });

export function filaDeLabor(labor: Labor): typeof labores.$inferInsert {
  const { id, empresaId, ...datos } = labor.instantanea();
  return { ...datos, id: id.valor, empresaId: empresaId.valor };
}

export function filaDeForma(forma: FormaDeLabor): typeof formasDeLabor.$inferInsert {
  const { id, empresaId, laborId, ...datos } = forma.instantanea();
  return { ...datos, id: id.valor, empresaId: empresaId.valor, laborId: laborId.valor };
}
