import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { RevisionDeCierreDeModulo } from '../../../../core/contratos/empresas.contratos.js';
import { incoherenciasDeLaCarga } from '../../../dominio/coherencia-de-la-carga.js';
import { fechaDeCorteDe } from '../../../dominio/saldo-inicial.js';
import { avisosDeCoherencia, idsParaNombrar } from './avisos-de-coherencia.js';
import type { DependenciasDeSaldosIniciales } from './dependencias-de-saldos-iniciales.js';
import { revisionDeCierreDePlanilla } from './revision-de-cierre.js';

type Lectura = Pick<DependenciasDeSaldosIniciales, 'unidadDeTrabajo' | 'consultas' | 'configuracion'>;

/**
 * La revisión de Planilla al cerrar la carga inicial (EM-2): avisa de las personas que ya trabajaban al corte y no
 * tienen saldo inicial, cuenta los saldos de toda la empresa y señala lo que parece incoherente (§29), sin dinero. Con
 * `planilla.carga_inicial.montos_en_revision` en `totales` suma las provisiones por tipo. Empresas junta las revisiones.
 */
export class RevisarCierreDeCargaEnPlanilla {
  constructor(private readonly dependencias: Lectura) {}

  ejecutar(operador: Operador, { fechaDeInicio }: { fechaDeInicio: string }): Promise<RevisionDeCierreDeModulo> {
    const { unidadDeTrabajo, consultas, configuracion } = this.dependencias;
    const corte = fechaDeCorteDe(fechaDeInicio);
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const ajustes = await configuracion.leer(operador);
      const banderas = await consultas.banderasDeLaRevision(corte, ajustes.topeDeDiasDeVacaciones);
      const incoherencias = incoherenciasDeLaCarga(banderas, {
        corte,
        politicaDeIndemnizacion: ajustes.politicaDeIndemnizacion,
      });
      return revisionDeCierreDePlanilla({
        corte,
        conteo: await consultas.conteoDeLaRevision(corte),
        visiblesSinSaldo: await consultas.trabajadoresSinSaldo(corte),
        avisosDeCoherencia: avisosDeCoherencia(
          incoherencias,
          await consultas.trabajadoresPorId(idsParaNombrar(incoherencias)),
        ),
        totales: ajustes.montosEnRevision === 'totales' ? await consultas.totalesDeLaEmpresa() : null,
      });
    });
  }
}
