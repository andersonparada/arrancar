import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { RegistroDiario } from '../../../dominio/registro-diario.js';
import type { ConsultasSuministros } from '../../puertos/consultas-suministros.js';
import type { PermisosDelOperador } from '../../puertos/eventos-de-jornadas.js';
import type { RepositorioRegistrosDiarios } from '../../puertos/repositorio-registros-diarios.js';
import type { DependenciasDeMovimientos } from '../movimientos-de-lote/dependencias-de-movimientos.js';

/** Lo que usan los casos de uso del registro del día: lo del libro de cabezas, porque las muertes van allí. */
export type DependenciasDeRegistrosDiarios = DependenciasDeMovimientos & {
  registros: RepositorioRegistrosDiarios;
  /** El alimento que salió de bodega también cuenta en la postura. */
  suministros: Pick<ConsultasSuministros, 'listar'>;
  permisos: PermisosDelOperador;
};

/** @throws RecursoNoEncontrado si no existe o es de una finca que el operador no ve. */
export async function registroExistente(
  registros: RepositorioRegistrosDiarios,
  registroId: string,
): Promise<RegistroDiario> {
  const registro = await registros.buscar(registroId);
  if (!registro) throw new RecursoNoEncontrado('La anotación');
  return registro;
}
