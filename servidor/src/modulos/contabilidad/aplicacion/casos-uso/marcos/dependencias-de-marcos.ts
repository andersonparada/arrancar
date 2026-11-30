import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { rotuloDelMarco } from '../../../dominio/marcos/marco.js';
import type { MarcoDesde } from '../../../dominio/marcos/marco-vigente.js';
import type { MarcoDto } from '../../dto/marco.dto.js';
import type { ConfiguracionDeMarco, RepositorioDeMarcos } from '../../puertos/puertos-de-marcos.js';

/** Lo que usan los casos de uso de los marcos contables. */
export interface DependenciasDeMarcos {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioDeMarcos;
  configuracion: ConfiguracionDeMarco;
  auditoria: Auditoria;
}

export const marcoADto = (fila: MarcoDesde): MarcoDto => ({
  ...fila,
  rotulo: rotuloDelMarco(fila, fila.desdeEjercicio),
});
