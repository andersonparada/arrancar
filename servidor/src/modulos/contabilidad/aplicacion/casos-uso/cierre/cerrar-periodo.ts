import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { etiquetaDeClave, fechasDeClave, mesesHasta } from '../../../dominio/cierre/calendario-de-cierre.js';
import {
  MesAnteriorAbierto,
  MesSinTerminar,
  MotivoDeCierreRequerido,
  RevisionCambio,
  UseCerrarEjercicio,
} from '../../../dominio/cierre/errores-de-cierre.js';
import { exigirElAnioAnteriorParaDiciembre } from '../../../dominio/cierre/ejercicios-pendientes.js';
import { sinLoSoloAlRevisar } from '../../../dominio/cierre/revision-de-cierre.js';
import { ContabilidadSinIniciar } from '../../../dominio/errores.js';
import { MES_DE_CIERRE, type ClaveDePeriodo } from '../../../dominio/periodo.js';
import type { CierreDto } from '../../dto/cierre.dto.js';
import type { SaldoDeCuentaEnElPeriodo } from '../../puertos/puertos-de-cierre.js';
import { ArmadorDeRevision, type RevisionArmada } from './armador-de-revision.js';
import { RECURSO_DE_PERIODOS, type DependenciasDeCierre } from './dependencias-de-cierre.js';
import { aPeriodoDto } from './dtos-de-cierre.js';

/** Lo que se pide para cerrar: la huella de la revisión que vio quien cierra y el motivo (si la revisión lo exige). */
export interface PedidoDeCierre {
  huella: string;
  motivo?: string | null;
}

/** Los saldos por cuenta como quedan en la auditoría: dinero como texto. */
export const saldosParaAuditoria = (saldos: readonly SaldoDeCuentaEnElPeriodo[]) =>
  saldos.map(({ cuentaId, debeCentavos, haberCentavos }) => ({
    cuentaId,
    debe: deCentavos(debeCentavos),
    haber: deCentavos(haberCentavos),
  }));

/**
 * Cierra un mes (`periodos.cerrar`): con el candado de contabilizar, crea los meses del ejercicio hasta él, exige que
 * los anteriores estén cerrados, vuelve a armar la revisión y la compara con la que vio quien cierra (huella). Si hay
 * hallazgos que piden motivo, lo exige. Guarda los saldos por cuenta del mes, da a las partidas su número de Diario
 * (P-3 b, en orden de fecha), deja el período cerrado con su revisión y lo audita.
 */
export class CerrarPeriodo {
  private readonly armador: ArmadorDeRevision;

  constructor(private readonly dependencias: DependenciasDeCierre) {
    this.armador = new ArmadorDeRevision(dependencias);
  }

  /**
   * @throws UseCerrarEjercicio con el período 13; ContabilidadSinIniciar, PeriodoAnteriorAlInicio, PeriodoYaCerrado, PeriodoDefinitivo,
   * MesAnteriorAbierto, MesSinTerminar (hoy no es posterior al último día del mes), RevisionCambio si la huella ya no coincide, MotivoDeCierreRequerido.
   */
  async ejecutar(operador: Operador, clave: ClaveDePeriodo, pedido: PedidoDeCierre): Promise<CierreDto> {
    if (clave.mes === MES_DE_CIERRE) throw new UseCerrarEjercicio();
    const { unidadDeTrabajo, inicios } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await inicios.bloquearContabilizacion();
      await this.prepararMeses(operador, clave);
      const armada = await this.armador.armar(operador, clave);
      this.exigirCerrable(armada, pedido);
      return this.cerrar(operador, { clave, armada, motivo: pedido.motivo?.trim() || null });
    });
  }

  private async prepararMeses(operador: Operador, clave: ClaveDePeriodo): Promise<void> {
    const { inicios, periodos, reloj } = this.dependencias;
    const inicio = await inicios.obtener('compartido');
    if (!inicio) throw new ContabilidadSinIniciar();
    await periodos.asegurarMeses(mesesHasta(clave, inicio.fecha));
    const bloqueado = await periodos.bloquear(clave);
    if (!bloqueado) throw new RecursoNoEncontrado('El período');
    bloqueado.periodo.exigirCerrable();
    const anterior = await periodos.primerAbiertoAnterior(clave);
    if (anterior) throw new MesAnteriorAbierto(etiquetaDeClave(anterior));
    exigirElAnioAnteriorParaDiciembre({ clave, periodos: await periodos.listar(), fechaDeInicio: inicio.fecha });
    const { hasta } = fechasDeClave(clave);
    if ((await reloj.hoy(operador)) <= hasta) throw new MesSinTerminar(etiquetaDeClave(clave), hasta);
  }

  private exigirCerrable(armada: RevisionArmada, pedido: PedidoDeCierre): void {
    if (armada.huella !== pedido.huella) throw new RevisionCambio(armada.huella);
    if (armada.exigeMotivo && !pedido.motivo?.trim()) throw new MotivoDeCierreRequerido();
  }

  private async cerrar(
    operador: Operador,
    datos: { clave: ClaveDePeriodo; armada: RevisionArmada; motivo: string | null },
  ): Promise<CierreDto> {
    const { periodos, saldos, diario, auditoria } = this.dependencias;
    const { clave, armada, motivo } = datos;
    const delMes = await saldos.calcular(clave);
    await saldos.guardar(clave, delMes);
    const partidasNumeradas = await diario.numerar(clave);
    const { hallazgos, cifras } = sinLoSoloAlRevisar(armada.revision);
    const revision = { hallazgos, cifras, huella: armada.huella };
    await periodos.marcarCerrado(clave, { usuarioId: operador.usuarioId, ahora: new Date(), revision, motivo });
    await auditoria.registrar({
      recurso: RECURSO_DE_PERIODOS,
      registroId: `${operador.empresaId}:${etiquetaDeClave(clave)}`,
      accion: 'cerrar',
      anterior: { periodo: etiquetaDeClave(clave), revision, saldos: saldosParaAuditoria(delMes), partidasNumeradas },
      motivo,
    });
    return this.resultado(clave, { partidasNumeradas, cuentasConSaldos: delMes.length });
  }

  private async resultado(
    clave: ClaveDePeriodo,
    cifras: Pick<CierreDto, 'partidasNumeradas' | 'cuentasConSaldos'>,
  ): Promise<CierreDto> {
    const listados = await this.dependencias.periodos.listar();
    const periodo = listados.find(({ ejercicio, mes }) => ejercicio === clave.ejercicio && mes === clave.mes)!;
    return { periodo: aPeriodoDto(periodo), ...cifras };
  }
}
