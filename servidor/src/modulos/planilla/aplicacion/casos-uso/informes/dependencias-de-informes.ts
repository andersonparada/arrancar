import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { EmbargosSinPermiso } from '../../../dominio/errores-de-descuento.js';
import { InformeYaAnulado } from '../../../dominio/embargos/errores-de-informe.js';
import { avisosDelInforme } from '../../../dominio/embargos/informe.js';
import type { VistaDeDescuentos } from '../../dto/descuento.dto.js';
import type { InformeDto } from '../../dto/informe.dto.js';
import type { RepositorioDeDescuentos } from '../../puertos/puertos-de-descuentos.js';
import type { InformeAlJuzgado, RepositorioDeInformes } from '../../puertos/puertos-de-informes.js';

export interface DependenciasDeInformes {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  reloj: Reloj;
  descuentos: RepositorioDeDescuentos;
  informes: RepositorioDeInformes;
}

/** Un informe no mueve dinero: basta ver embargos. @throws EmbargosSinPermiso */
export function exigirVerEmbargos(vista: VistaDeDescuentos): void {
  if (!vista.verEmbargos) throw new EmbargosSinPermiso();
}

export const aInformeDto = (informe: InformeAlJuzgado): InformeDto => ({
  ...informe,
  avisos: avisosDelInforme(informe),
});

/** @throws RecursoNoEncontrado o InformeYaAnulado. */
export async function informeVigente(informes: RepositorioDeInformes, id: string): Promise<InformeAlJuzgado> {
  const informe = await informes.bloquear(id);
  if (!informe) throw new RecursoNoEncontrado('El informe');
  if (informe.estado === 'anulado') throw new InformeYaAnulado();
  return informe;
}
