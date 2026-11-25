import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { ConfiguracionDeParcelas } from '../../puertos/configuracion-y-avisos.js';
import type { ConsultasContratos } from '../../puertos/contratos.js';
import type { ConsultasCuotas } from '../../puertos/cuotas.js';
import type { LecturasDeReportesDeParcelas, LecturasDeReportesDeTenencia } from '../../puertos/lecturas-de-reportes.js';

/** Lo que usan los reportes de Parcelas: solo lecturas, todas dentro de la transacción del operador. */
export interface DependenciasDeReportes {
  unidadDeTrabajo: UnidadDeTrabajo;
  reloj: Reloj;
  configuracion: ConfiguracionDeParcelas;
  lecturasDeParcelas: LecturasDeReportesDeParcelas;
  lecturasDeTenencia: LecturasDeReportesDeTenencia;
  consultasDeContratos: ConsultasContratos;
  consultasDeCuotas: ConsultasCuotas;
}

/** La fecha pedida o, si falta, la de hoy en la zona horaria de la empresa. */
export async function fechaOHoy(
  dependencias: Pick<DependenciasDeReportes, 'reloj'>,
  operador: Operador,
  fecha: string | undefined,
): Promise<string> {
  return fecha ?? (await dependencias.reloj.hoy(operador));
}
