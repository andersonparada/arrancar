import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import type { DibujoDto } from '../../aplicacion/dto/dibujo.dto.js';
import { Dibujo } from '../../dominio/dibujo/dibujo.js';
import type { dibujos } from './dibujos.tablas.js';

type Fila = typeof dibujos.$inferSelect;

export const mapeadorDeDibujo = {
  aEntidad({ id, empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...campos }: Fila): Dibujo {
    return Dibujo.reconstruir({ ...campos, id: Identificador.desde(id), empresaId: Identificador.desde(empresaId) });
  },

  aFila(dibujo: Dibujo): typeof dibujos.$inferInsert {
    const { id, empresaId, ...datos } = dibujo.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor };
  },

  aDto(fila: Fila): DibujoDto {
    const {
      empresaId,
      localidadId,
      claveDeIdempotencia,
      hashDelContenido,
      huellaDeArchivo,
      geometriaDelPlano,
      anuladoEn,
      anuladoPor,
      creadoEn,
      actualizadoEn,
      creadoPor,
      actualizadoPor,
      ...dto
    } = fila;
    return { ...dto, avisos: [] };
  },
};
