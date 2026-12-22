import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { ConversorDeSuperficies } from '../../conversor-de-superficies.js';
import type {
  ConfiguracionDeDivisiones,
  ConsultasDeDivisiones,
  CostosParaDividir,
  RepositorioDeDivisiones,
} from '../../puertos/divisiones.js';
import type { FotosDeDivision } from '../../puertos/fotos-de-division.js';
import type {
  ConsultasDeProduccionesEsperadas,
  RepositorioDeProduccionesEsperadas,
} from '../../puertos/producciones-esperadas.js';
import type { RepositorioDePresupuesto } from '../../puertos/presupuesto.js';
import type { AuxiliarDeCostos, FechaDeInicioDeLaEmpresa } from '../../puertos/labores.js';
import type { ConsultasCiclos, RepositorioCiclos } from '../../puertos/repositorio-ciclos.js';
import type { ReferenciasDeSiembras } from '../../puertos/siembras.js';
import type { ValidadorDeAreaSembrada } from '../../validador-de-area-sembrada.js';

/** Lo que usan los casos de uso de las divisiones de ciclo. */
export interface DependenciasDeDivisiones {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  reloj: Reloj;
  ciclos: RepositorioCiclos;
  consultasDeCiclos: ConsultasCiclos;
  referencias: ReferenciasDeSiembras;
  conversor: ConversorDeSuperficies;
  validador: ValidadorDeAreaSembrada;
  auxiliar: AuxiliarDeCostos;
  repositorio: RepositorioDeDivisiones;
  consultas: ConsultasDeDivisiones;
  costos: CostosParaDividir;
  presupuesto: RepositorioDePresupuesto;
  /** La producción esperada por coproducto se reparte entre el origen y el ciclo nuevo. */
  produccionesEsperadas: {
    repositorio: RepositorioDeProduccionesEsperadas;
    consultas: ConsultasDeProduccionesEsperadas;
  };
  /** La foto del origen que guardó la auditoría al dividir, para devolverle su producción esperada al anular. */
  fotos: FotosDeDivision;
  fechaDeInicio: FechaDeInicioDeLaEmpresa;
  configuracion: ConfiguracionDeDivisiones;
}
