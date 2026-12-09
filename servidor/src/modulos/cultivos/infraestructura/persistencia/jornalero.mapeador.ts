import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import { crearSiHayTexto, valorDe } from '../../../core/compartido/dominio/objeto-valor.js';
import { Dpi } from '../../../core/compartido/dominio/objetos-valor/dpi.js';
import type { JornaleroDto } from '../../aplicacion/dto/jornalero.dto.js';
import { Jornalero } from '../../dominio/jornalero.js';
import type { jornaleros } from './jornaleros.tablas.js';

type Fila = typeof jornaleros.$inferSelect;

/** Traduce entre la fila de la tabla, la entidad y lo que ve la pantalla. */
export const mapeadorDeJornalero = {
  aEntidad({ id, empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...campos }: Fila): Jornalero {
    return Jornalero.reconstruir({
      ...campos,
      id: Identificador.desde(id),
      empresaId: Identificador.desde(empresaId),
      dpi: crearSiHayTexto(campos.dpi, Dpi.crear),
    });
  },

  aFila(jornalero: Jornalero): typeof jornaleros.$inferInsert {
    const { id, empresaId, ...datos } = jornalero.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor, dpi: valorDe(datos.dpi) };
  },

  aDto({ empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...dto }: Fila): JornaleroDto {
    return dto;
  },
};
