import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Correlativos } from '../../../../core/compartido/aplicacion/correlativos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { ConsultasDeLabores, FechaDeInicioDeLaEmpresa } from '../../puertos/labores.js';
import type { JornalesDePlanilla, LaboresDelDia } from '../../puertos/labores-del-dia.js';
import type { RepositorioCiclos } from '../../puertos/repositorio-ciclos.js';

export interface DependenciasDelDia {
  auditoria: Auditoria;
  reloj: Reloj;
  correlativos: Correlativos;
  ciclos: RepositorioCiclos;
  consultas: ConsultasDeLabores;
  labores: LaboresDelDia;
  jornales: JornalesDePlanilla;
  fechaDeInicio: FechaDeInicioDeLaEmpresa;
}
