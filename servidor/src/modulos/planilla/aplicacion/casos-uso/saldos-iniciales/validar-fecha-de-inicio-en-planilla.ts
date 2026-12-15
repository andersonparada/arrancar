import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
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
 * el cambio si algún saldo es de una relación que empezó desde la fecha nueva; si no, pone el día de corte nuevo.
 */
export class ValidarFechaDeInicioEnPlanilla {
  constructor(private readonly dependencias: Lectura) {}

  /** @throws SaldosConRelacionPosterior si algún saldo quedaría con una relación iniciada después del corte. */
  ejecutar(operador: Operador, aviso: AvisoDeFechaDeInicio): Promise<void> {
    const { unidadDeTrabajo, consultas, repositorio } = this.dependencias;
    return unidadDeTrabajo.ejecutar({ ...operador, empresaId: aviso.empresaId }, async () => {
      const conflictos = await consultas.saldosConRelacionDesde(aviso.fechaDeInicio);
      if (conflictos > 0) throw new SaldosConRelacionPosterior(conflictos);
      await repositorio.reubicar(fechaDeCorteDe(aviso.fechaDeInicio));
    });
  }
}
