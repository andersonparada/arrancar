import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { AlcanceDeConteo } from '../../dominio/conteo.js';
import type { TopesDeIndicadores } from '../../dominio/indicadores-por-finca.js';
import type { Especie, ParametrosDeEspecie } from '../../dominio/especies.js';
import type { ValoresPorEspecie } from '../../dominio/parametros-de-especie.js';
import type { TopeDeMortalidad } from '../../dominio/tope-de-mortalidad.js';

/** Lo que Ganadería lee de la configuración por niveles (empresa, instalación). */
export interface ConfiguracionDeGanaderia {
  /** Las especies que la empresa configuró como suyas (aún sin filtrar por lo que el sistema sabe manejar). */
  especiesHabilitadas(operador: Operador): Promise<Especie[]>;
  /** Lo que la configuración dice de un parámetro por especie; lo que no dice lo pone el catálogo. */
  parametro(operador: Operador, clave: keyof ParametrosDeEspecie): Promise<ValoresPorEspecie>;
  /** El tope diario de muertes y descartes sin causa de los lotes de la especie. */
  topeDeMortalidad(operador: Operador, especie: Especie): Promise<TopeDeMortalidad>;
  /** Si los conteos se abren por finca o por potrero. */
  alcancePredeterminadoDeConteo(operador: Operador): Promise<AlcanceDeConteo>;
  /** Si el alta y los traslados exigen el potrero. */
  potreroObligatorio(operador: Operador): Promise<boolean>;
  /** Kilos que pesa una unidad animal (UA) para la carga de los potreros. */
  kgPorUnidadAnimal(operador: Operador): Promise<number>;
  /** Meses que se suman a `meses_hembra_de_reemplazo` para que una novilla cuente como vientre en los indicadores. */
  mesesExtraParaVientre(operador: Operador): Promise<number>;
  /** Si el ganado en sociedad entra en los indicadores reproductivos. */
  incluirEnSociedadEnIndicadores(operador: Operador): Promise<boolean>;
  /** Los topes de intervalo y de días abiertos (lo que pasa es atípico) y los días de la alerta de vacías. */
  topesDeIndicadores(operador: Operador): Promise<TopesDeIndicadores>;
  /** Meses de tolerancia de la edad en la revisión del cierre (el doble si el nacimiento es estimado). */
  toleranciaDeEdadEnMeses(operador: Operador): Promise<number>;
}
