import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Caja } from '../../../dominio/caja.js';
import type {
  ConsultasDeAccesosACajas,
  ConsultasDeCajas,
  ModoDeBloqueo,
  RepositorioDeCajas,
} from '../../puertos/puertos-de-cajas.js';
import type { RepositorioDeTurnos } from '../../puertos/puertos-de-turnos.js';
import type { GuardiaDeFunciones } from '../../guardia-de-funciones.js';

/** Lo que usan los casos de uso de las cajas. */
export interface DependenciasDeCajas {
  guardia: GuardiaDeFunciones;
  repositorio: RepositorioDeCajas;
  consultas: ConsultasDeCajas;
  auditoria: Auditoria;
  accesos: ConsultasDeAccesosACajas;
  turnos: Pick<RepositorioDeTurnos, 'hayAbierto'>;
}

/**
 * La caja con su fila bloqueada hasta el fin de la transacción.
 * @throws RecursoNoEncontrado si no existe o el operador no la ve.
 */
export async function cajaExistente(
  repositorio: RepositorioDeCajas,
  { id, modo }: { id: string; modo: ModoDeBloqueo },
): Promise<Caja> {
  const caja = await repositorio.bloquear(Identificador.desde(id), modo);
  if (!caja) throw new RecursoNoEncontrado('La caja');
  return caja;
}
