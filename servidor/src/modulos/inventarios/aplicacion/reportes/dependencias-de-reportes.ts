import type { CorreccionesDePesoDelPeriodo } from './puertos-de-reportes.js';
import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { VistaDelKardex } from '../dto/documento.dto.js';
import type { RepositorioDeCierres } from '../puertos/repositorio-de-cierres.js';
import type {
  LecturasDeAjustesDelReporte,
  LecturasDeConsumos,
  LecturasDeCuadre,
  LecturasDeExistenciasValuadas,
  LecturasDeFaltantesEnConteos,
  LecturasDeLibroYSemestral,
  LecturasDeRotacion,
  LecturasDeVencimientos,
} from './puertos-de-reportes.js';
import type { ReporteDto } from './reporte.js';

/** Los días de aviso de vencimiento de la empresa (`inventarios.vencimientos.dias_de_aviso`). */
export interface LectorDeDiasDeAviso {
  paraEmpresa(operador: Operador): Promise<number>;
}

/** Lo que usan los reportes de Inventarios (§13). */
export interface DependenciasDeReportes {
  unidadDeTrabajo: UnidadDeTrabajo;
  reloj: Reloj;
  cierres: RepositorioDeCierres;
  existenciasValuadas: LecturasDeExistenciasValuadas;
  vencimientos: LecturasDeVencimientos;
  rotacion: LecturasDeRotacion;
  consumos: LecturasDeConsumos;
  ajustes: LecturasDeAjustesDelReporte;
  faltantesEnConteos: LecturasDeFaltantesEnConteos;
  cuadre: LecturasDeCuadre;
  libro: LecturasDeLibroYSemestral;
  diasDeAviso: LectorDeDiasDeAviso;
  correccionesDePeso: CorreccionesDePesoDelPeriodo;
}

/** Un reporte: con sus filtros y lo que ve quien lo pide, arma el reporte que se muestra, se imprime o se exporta. */
export interface CasoDeReporte<Filtros> {
  ejecutar(operador: Operador, filtros: Filtros, vista: VistaDelKardex): Promise<ReporteDto>;
}
