import type { AltaRapidaDeTrabajadores } from '../alta-rapida/alta-rapida-de-trabajadores.js';
import type { PuestoDto } from '../../dto/puesto.dto.js';
import type { JornadasAlAprobar } from '../../puertos/puertos-de-jornadas-al-aprobar.js';
import type { ConsultasDelReparto } from '../../puertos/puertos-de-reparto.js';
import type { DependenciasDeJornadas } from './dependencias-de-jornadas.js';

export interface DependenciasDelReparto extends DependenciasDeJornadas {
  delReparto: ConsultasDelReparto;
  altaRapida: Pick<AltaRapidaDeTrabajadores, 'ejecutar'>;
  puestos: { obtener(puestoId: string): Promise<PuestoDto> };
  /** Qué jornadas ve el usuario por su alcance. */
  visibles: Pick<JornadasAlAprobar, 'visibles'>;
}
