import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { MedioDePago } from '../../../dominio/medio-de-pago.js';
import type { ConsultasMediosDePago } from '../../puertos/consultas-medios-de-pago.js';
import type { RepositorioMediosDePago } from '../../puertos/repositorio-medios-de-pago.js';

/** Lo que usan los casos de uso de los medios de pago. */
export interface DependenciasDeMediosDePago {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioMediosDePago;
  consultas: ConsultasMediosDePago;
  auditoria: Auditoria;
}

/** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
export async function medioDePagoExistente(repositorio: RepositorioMediosDePago, id: string): Promise<MedioDePago> {
  const medioDePago = await repositorio.buscar(Identificador.desde(id));
  if (!medioDePago) throw new RecursoNoEncontrado('El medio de pago');
  return medioDePago;
}
