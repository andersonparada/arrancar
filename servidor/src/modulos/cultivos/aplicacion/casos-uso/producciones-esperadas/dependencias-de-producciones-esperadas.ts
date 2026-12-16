import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { ReferenciasDeCosechas } from '../../puertos/cosechas.js';
import type {
  ConsultasDeProduccionesEsperadas,
  RepositorioDeProduccionesEsperadas,
} from '../../puertos/producciones-esperadas.js';
import type { ConsultasCiclos, RepositorioCiclos } from '../../puertos/repositorio-ciclos.js';

/** Lo que usan los casos de uso de la producción esperada por coproducto. */
export interface DependenciasDeProduccionesEsperadas {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  ciclos: RepositorioCiclos;
  consultasDeCiclos: ConsultasCiclos;
  repositorio: RepositorioDeProduccionesEsperadas;
  consultas: ConsultasDeProduccionesEsperadas;
  referencias: Pick<ReferenciasDeCosechas, 'productosDelCultivo'>;
}
