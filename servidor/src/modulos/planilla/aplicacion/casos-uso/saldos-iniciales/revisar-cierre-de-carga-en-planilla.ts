import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { RevisionDeCierreDeModulo } from '../../../../core/contratos/empresas.contratos.js';
import { incoherenciasDeLaCarga } from '../../../dominio/coherencia-de-la-carga.js';
import { fechaDeCorteDe } from '../../../dominio/saldo-inicial.js';
import { avisosDeCoherencia, idsParaNombrar } from './avisos-de-coherencia.js';
import type { DependenciasDeSaldosIniciales } from './dependencias-de-saldos-iniciales.js';
import { revisionDeCierreDePlanilla } from './revision-de-cierre.js';

type Lectura = Pick<
  DependenciasDeSaldosIniciales,
  'unidadDeTrabajo' | 'consultas' | 'configuracion' | 'permisoDeMontos' | 'trabajadores'
>;

type Ajustes = Awaited<ReturnType<Lectura['configuracion']['leer']>>;

async function debeMostrarTotales(
  montosEnRevision: 'ninguno' | 'totales',
  permisoDeMontos: Lectura['permisoDeMontos'],
  operador: Operador,
): Promise<boolean> {
  return montosEnRevision === 'totales' && (await permisoDeMontos.puedeVer(operador));
}

/**
 * La revisión de Planilla al cerrar la carga inicial (EM-2): avisa de las personas que ya trabajaban al corte y no
 * tienen saldo inicial, cuenta los saldos de toda la empresa y señala lo que parece incoherente (§29), sin dinero. Con
 * `planilla.carga_inicial.montos_en_revision` en `totales` suma las provisiones por tipo de lo que el operador ve, y solo
 * si puede ver montos (`planilla.montos.ver`): sin él no hay cifras, así no se sacan provisiones por diferencia entre
 * consultas (S6, §29). Empresas junta las revisiones. Sin ningún trabajador no responde (QA-21, punto 7).
 */
export class RevisarCierreDeCargaEnPlanilla {
  constructor(private readonly dependencias: Lectura) {}

  ejecutar(operador: Operador, datos: { fechaDeInicio: string }): Promise<RevisionDeCierreDeModulo | null> {
    const { unidadDeTrabajo, trabajadores } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () =>
      (await trabajadores.enLaEmpresa()) ? this.revisar(operador, datos) : null,
    );
  }

  private async revisar(
    operador: Operador,
    { fechaDeInicio }: { fechaDeInicio: string },
  ): Promise<RevisionDeCierreDeModulo> {
    const { consultas, configuracion, permisoDeMontos } = this.dependencias;
    const corte = fechaDeCorteDe(fechaDeInicio);
    const ajustes = await configuracion.leer(operador);
    const incoherencias = await this.incoherencias(corte, ajustes);
    return revisionDeCierreDePlanilla({
      corte,
      conteo: await consultas.conteoDeLaRevision(corte),
      visiblesSinSaldo: await consultas.trabajadoresSinSaldo(corte),
      avisosDeCoherencia: avisosDeCoherencia(
        incoherencias,
        await consultas.trabajadoresPorId(idsParaNombrar(incoherencias)),
      ),
      totales: (await debeMostrarTotales(ajustes.montosEnRevision, permisoDeMontos, operador))
        ? await consultas.totalesVisibles()
        : null,
    });
  }

  private async incoherencias(corte: string, ajustes: Ajustes) {
    const banderas = await this.dependencias.consultas.banderasDeLaRevision(corte, ajustes.topeDeDiasDeVacaciones);
    return incoherenciasDeLaCarga(banderas, {
      corte,
      politicaDeIndemnizacion: ajustes.politicaDeIndemnizacion,
      registraProvisiones: ajustes.registraProvisiones,
    });
  }
}
