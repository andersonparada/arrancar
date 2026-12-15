import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { RevisionDeCierreDeModulo } from '../../../../core/contratos/empresas.contratos.js';
import { fechaDeCorteDe } from '../../../dominio/saldo-inicial.js';
import type { DependenciasDeSaldosIniciales } from './dependencias-de-saldos-iniciales.js';
import { revisionDeCierreDePlanilla } from './revision-de-cierre.js';

type Lectura = Pick<DependenciasDeSaldosIniciales, 'unidadDeTrabajo' | 'consultas'>;

/**
 * La revisión de Planilla al cerrar la carga inicial (EM-2): avisa de las personas que ya trabajaban al corte y no
 * tienen saldo inicial, y cuenta los saldos de toda la empresa, sin dinero. Empresas junta las revisiones de los módulos activos.
 */
export class RevisarCierreDeCargaEnPlanilla {
  constructor(private readonly dependencias: Lectura) {}

  ejecutar(operador: Operador, { fechaDeInicio }: { fechaDeInicio: string }): Promise<RevisionDeCierreDeModulo> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    const corte = fechaDeCorteDe(fechaDeInicio);
    return unidadDeTrabajo.ejecutar(operador, async () =>
      revisionDeCierreDePlanilla(
        await consultas.conteoDeLaRevision(corte),
        await consultas.trabajadoresSinSaldo(corte),
        corte,
      ),
    );
  }
}
