import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { PlanillasAnterioresAlInicio } from '../../../dominio/periodo-anterior-al-inicio.js';
import { SaldosConRelacionPosterior } from '../../../dominio/errores-de-saldo-inicial.js';
import { fechaDeCorteDe } from '../../../dominio/saldo-inicial.js';
import type { DependenciasDeSaldosIniciales } from './dependencias-de-saldos-iniciales.js';

type Lectura = Pick<DependenciasDeSaldosIniciales, 'unidadDeTrabajo' | 'consultas' | 'repositorio'>;

/** Lo que trae el aviso `empresas.fecha_de_inicio_por_cambiar`. */
export interface AvisoDeFechaDeInicio {
  empresaId: string;
  /** La fecha nueva, `AAAA-MM-DD`. */
  fechaDeInicio: string;
}

/**
 * Responde al aviso `empresas.fecha_de_inicio_por_cambiar`, que llega dentro de la transacción de Empresas (§8). Rechaza
 * el cambio si deja planillas aprobadas terminadas antes de la fecha nueva, o si algún saldo es de una relación que
 * empezó desde ella; si no, pone el día de corte nuevo.
 */
export class ValidarFechaDeInicioEnPlanilla {
  constructor(private readonly dependencias: Lectura) {}

  /**
   * @throws PlanillasAnterioresAlInicio si alguna planilla aprobada quedaría antes del inicio.
   * @throws SaldosConRelacionPosterior si algún saldo quedaría con una relación iniciada después del corte.
   */
  ejecutar(operador: Operador, aviso: AvisoDeFechaDeInicio): Promise<void> {
    const { unidadDeTrabajo, consultas, repositorio } = this.dependencias;
    return unidadDeTrabajo.ejecutar({ ...operador, empresaId: aviso.empresaId }, async () => {
      const anteriores = await consultas.planillasAprobadasAntesDe(aviso.fechaDeInicio);
      if (anteriores) throw new PlanillasAnterioresAlInicio({ ...anteriores, inicio: aviso.fechaDeInicio });
      const conflictos = await consultas.saldosConRelacionDesde(aviso.fechaDeInicio);
      if (conflictos > 0) throw new SaldosConRelacionPosterior(conflictos);
      await repositorio.reubicar(fechaDeCorteDe(aviso.fechaDeInicio));
    });
  }
}
