import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import type { AsuetoDeEmpresaDto } from '../../aplicacion/dto/asueto-de-empresa.dto.js';
import { AsuetoDeEmpresa } from '../../dominio/asueto-de-empresa.js';
import type { asuetosDeEmpresa } from './asuetos-de-empresa.tablas.js';

type Fila = typeof asuetosDeEmpresa.$inferSelect;
type FilaConLocalidad = Fila & { localidadNombre: string | null };

/** Traduce entre la fila de la tabla, la entidad y lo que ve la pantalla. */
export const mapeadorDeAsuetoDeEmpresa = {
  aEntidad({ id, empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...guardado }: Fila): AsuetoDeEmpresa {
    const { concedidoEn, ...campos } = guardado;
    return AsuetoDeEmpresa.reconstruir({
      ...campos,
      id: Identificador.desde(id),
      empresaId: Identificador.desde(empresaId),
    });
  },

  aFila(asuetoDeEmpresa: AsuetoDeEmpresa): typeof asuetosDeEmpresa.$inferInsert {
    const { id, empresaId, ...datos } = asuetoDeEmpresa.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor };
  },

  aDto({
    empresaId,
    creadoEn,
    actualizadoEn,
    creadoPor,
    actualizadoPor,
    inactivoDesde,
    concedidoEn,
    ...dto
  }: FilaConLocalidad): AsuetoDeEmpresaDto {
    return dto;
  },
};
