import type { AltaRapidaDeTrabajadores } from '../alta-rapida/alta-rapida-de-trabajadores.js';
import type { ConsultasDelReparto } from '../../puertos/puertos-de-reparto.js';
import type { DependenciasDeJornadas } from './dependencias-de-jornadas.js';

export interface DependenciasDelReparto extends DependenciasDeJornadas {
  delReparto: ConsultasDelReparto;
  altaRapida: Pick<AltaRapidaDeTrabajadores, 'ejecutar'>;
}
