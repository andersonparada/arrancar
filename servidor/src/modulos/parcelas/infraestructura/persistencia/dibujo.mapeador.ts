import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import type { DibujoDto, DibujoResumenDto } from '../../aplicacion/dto/dibujo.dto.js';
import { Dibujo } from '../../dominio/dibujo/dibujo.js';
import type { dibujos } from './dibujos.tablas.js';

type Fila = typeof dibujos.$inferSelect;

type FilaDeLista = Omit<Fila, 'geometria' | 'esquinas'>;

/** Quita las columnas que no salen del servidor. */
function sinInternos<T extends FilaDeLista | Omit<Fila, 'geometriaDelPlano'>>(fila: T) {
  const {
    empresaId,
    localidadId,
    claveDeIdempotencia,
    hashDelContenido,
    huellaDeArchivo,
    anuladoEn,
    anuladoPor,
    creadoEn,
    actualizadoEn,
    creadoPor,
    actualizadoPor,
    ...publicos
  } = fila;
  return publicos;
}

export const mapeadorDeDibujo = {
  aEntidad({ id, empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...campos }: Fila): Dibujo {
    return Dibujo.reconstruir({ ...campos, id: Identificador.desde(id), empresaId: Identificador.desde(empresaId) });
  },

  aFila(dibujo: Dibujo): typeof dibujos.$inferInsert {
    const { id, empresaId, ...datos } = dibujo.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor };
  },

  aDto({ geometriaDelPlano, ...fila }: Fila): DibujoDto {
    return { ...sinInternos(fila), avisos: [] };
  },

  aResumen(fila: FilaDeLista): DibujoResumenDto {
    return { ...sinInternos(fila), avisos: [] };
  },
};
