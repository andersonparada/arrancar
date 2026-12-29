import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { etiquetaDeClave } from '../../../dominio/cierre/calendario-de-cierre.js';
import { MotivoDeReaperturaRequerido, SoloSeReabreElUltimo } from '../../../dominio/cierre/errores-de-cierre.js';
import { UseReabrirEjercicio } from '../../../dominio/cierre/errores-de-ejercicio.js';
import { MES_DE_CIERRE, type ClaveDePeriodo } from '../../../dominio/periodo.js';
import type { PeriodoDto } from '../../dto/cierre.dto.js';
import type { ConstanciaDeCierre } from '../../puertos/puertos-de-cierre.js';
import { saldosParaAuditoria } from './cerrar-periodo.js';
import { RECURSO_DE_PERIODOS, type DependenciasDeCierre } from './dependencias-de-cierre.js';
import { aPeriodoDto } from './dtos-de-cierre.js';

const MAXIMO_DEL_MOTIVO = 500;

/** Lo que queda en la auditoría de lo que se reabre: la revisión con que se cerró y lo que tenía guardado. */
export const delCierre = (constancia: ConstanciaDeCierre | null) => {
  if (!constancia) return { cerradoEn: null, cerradoPor: null, motivoDeCierre: null, revision: null };
  return {
    cerradoEn: constancia.cerradoEn.toISOString(),
    cerradoPor: constancia.cerradoPor,
    motivoDeCierre: constancia.motivoDeCierre,
    revision: constancia.revision,
  };
};

/**
 * Reabre el último período cerrado (`periodos.reabrir`), de uno en uno y con motivo: borra sus saldos por cuenta y los
 * números de Diario que se dieron al cerrarlo, y deja en la auditoría (permanente) lo que tenía. Un período definitivo
 * (impreso o de un ejercicio cerrado) no se reabre.
 */
export class ReabrirPeriodo {
  constructor(private readonly dependencias: DependenciasDeCierre) {}

  /**
   * @throws UseReabrirEjercicio con el período 13; MotivoDeReaperturaRequerido, RecursoNoEncontrado, PeriodoNoEstaCerrado, PeriodoDefinitivo,
   * SoloSeReabreElUltimo si hay otro período cerrado después.
   */
  async ejecutar(operador: Operador, clave: ClaveDePeriodo, datos: { motivo: string }): Promise<PeriodoDto> {
    if (clave.mes === MES_DE_CIERRE) throw new UseReabrirEjercicio();
    const { unidadDeTrabajo, inicios } = this.dependencias;
    const motivo = datos.motivo?.trim() ?? '';
    if (!motivo || motivo.length > MAXIMO_DEL_MOTIVO) throw new MotivoDeReaperturaRequerido();
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await inicios.bloquearContabilizacion();
      await this.exigirReabrible(clave);
      await this.reabrir(operador, { clave, motivo });
      return this.resultado(clave);
    });
  }

  private async exigirReabrible(clave: ClaveDePeriodo): Promise<void> {
    const { periodos } = this.dependencias;
    const bloqueado = await periodos.bloquear(clave);
    if (!bloqueado) throw new RecursoNoEncontrado('El período');
    bloqueado.periodo.exigirReabrible();
    const ultimo = await periodos.ultimoNoAbierto();
    if (ultimo && (ultimo.ejercicio !== clave.ejercicio || ultimo.mes !== clave.mes))
      throw new SoloSeReabreElUltimo(etiquetaDeClave(ultimo));
  }

  private async reabrir(operador: Operador, datos: { clave: ClaveDePeriodo; motivo: string }): Promise<void> {
    const { periodos, saldos, diario, auditoria } = this.dependencias;
    const { clave, motivo } = datos;
    const constancia = (await periodos.bloquear(clave))!.constancia;
    const guardados = await saldos.obtener(clave);
    await saldos.borrar(clave);
    const numerosQuitados = await diario.quitarNumeros(clave);
    await periodos.marcarReabierto(clave);
    await auditoria.registrar({
      recurso: RECURSO_DE_PERIODOS,
      registroId: `${operador.empresaId}:${etiquetaDeClave(clave)}`,
      accion: 'reabrir',
      anterior: {
        periodo: etiquetaDeClave(clave),
        ...delCierre(constancia),
        saldos: saldosParaAuditoria(guardados),
        numerosDeDiarioQuitados: numerosQuitados,
      },
      motivo,
    });
  }

  private async resultado(clave: ClaveDePeriodo): Promise<PeriodoDto> {
    const listados = await this.dependencias.periodos.listar();
    return aPeriodoDto(listados.find(({ ejercicio, mes }) => ejercicio === clave.ejercicio && mes === clave.mes)!);
  }
}
