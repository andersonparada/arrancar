import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import type { NumeracionRegistradaDto } from '../../aplicacion/dto/numeracion.dto.js';
import { NumeracionDeControl } from '../../dominio/numeracion-de-control.js';
import type { numeracionesDeControl } from './numeraciones-de-control.tablas.js';

type Fila = typeof numeracionesDeControl.$inferSelect;

/** Traduce entre la fila de la tabla, la entidad y lo que ve la pantalla. */
export const mapeadorDeNumeracion = {
  aEntidad(fila: Fila): NumeracionDeControl {
    return NumeracionDeControl.reconstruir({
      id: Identificador.desde(fila.id),
      empresaId: Identificador.desde(fila.empresaId),
      nombre: fila.nombre,
      documento: fila.documento,
      formaId: fila.formaId,
      cajaId: fila.cajaId,
      prefijo: fila.prefijo,
      activa: fila.activa,
    });
  },

  aFila(numeracion: NumeracionDeControl): typeof numeracionesDeControl.$inferInsert {
    const { id, empresaId, formaId, cajaId, ...datos } = numeracion.instantanea();
    return {
      ...datos,
      id: id.valor,
      empresaId: empresaId.valor,
      formaId,
      cajaId,
      claseDeForma: formaId ? 'control' : null,
    };
  },

  aDto(fila: Fila & { formaNombre: string | null; cajaNombre: string | null }): NumeracionRegistradaDto {
    return {
      id: fila.id,
      nombre: fila.nombre,
      documento: fila.documento,
      formaId: fila.formaId,
      formaNombre: fila.formaNombre,
      cajaId: fila.cajaId,
      cajaNombre: fila.cajaNombre,
      prefijo: fila.prefijo,
      activa: fila.activa,
    };
  },
};
