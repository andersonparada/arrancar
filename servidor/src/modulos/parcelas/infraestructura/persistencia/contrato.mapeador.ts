import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import type { ContratoDto, ParcelaDeContratoDto } from '../../aplicacion/dto/contrato.dto.js';
import { Contrato } from '../../dominio/contrato.js';
import type { contratos } from './contratos.tablas.js';

type Fila = typeof contratos.$inferSelect;

/** Traduce entre la fila de la tabla, la entidad y lo que ve la pantalla. */
export const mapeadorDeContrato = {
  aEntidad({ id, empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...campos }: Fila): Contrato {
    return Contrato.reconstruir({
      ...campos,
      id: Identificador.desde(id),
      empresaId: Identificador.desde(empresaId),
    });
  },

  aFila(contrato: Contrato): typeof contratos.$inferInsert {
    const { id, empresaId, ...datos } = contrato.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor };
  },

  /** Sin banderas de inscripción: las calcula el caso de uso con la fecha de hoy y los umbrales de la configuración. */
  aDto(fila: Fila, extras: { localidadNombre: string; parcelas: ParcelaDeContratoDto[] }): ContratoDto {
    const { empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, anuladoPor, anuladoEn, ...campos } = fila;
    return {
      ...campos,
      anuladoEn: anuladoEn?.toISOString() ?? null,
      localidadNombre: extras.localidadNombre,
      parcelas: extras.parcelas,
      debeInscribirse: false,
      revisarInscripcion: false,
    };
  },
};
