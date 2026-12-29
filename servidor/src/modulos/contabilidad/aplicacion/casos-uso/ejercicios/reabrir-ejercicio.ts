import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { etiquetaDeClave } from '../../../dominio/cierre/calendario-de-cierre.js';
import { MotivoDeReaperturaRequerido, SoloSeReabreElUltimo } from '../../../dominio/cierre/errores-de-cierre.js';
import { EjercicioNoEstaCerrado } from '../../../dominio/cierre/errores-de-ejercicio.js';
import { MES_DE_CIERRE, type ClaveDePeriodo } from '../../../dominio/periodo.js';
import type { EjercicioReabiertoDto, ReversaDelEjercicioDto } from '../../dto/ejercicio.dto.js';
import type { PeriodoBloqueado } from '../../puertos/puertos-de-cierre.js';
import type { ConstanciaDeEjercicio } from '../../puertos/puertos-de-ejercicios.js';
import { saldosParaAuditoria } from '../cierre/cerrar-periodo.js';
import { delCierre } from '../cierre/reabrir-periodo.js';
import { RECURSO_DE_PERIODOS } from '../cierre/dependencias-de-cierre.js';
import type { DependenciasDeEjercicios } from './dependencias-de-ejercicios.js';
import { PartidasDelEjercicio } from './partidas-del-ejercicio.js';

const MAXIMO_DEL_MOTIVO = 500;

export interface PedidoDeReapertura {
  motivo: string;
  /** Sin ver reportes, las reversas se listan sin montos. */
  veCifras: boolean;
  /** Sin ver partidas, las reversas se listan sin glosa. */
  vePartidas: boolean;
}

interface Reapertura {
  clave: ClaveDePeriodo;
  constancia: ConstanciaDeEjercicio | null;
  motivo: string;
}

/**
 * Reabre un año cerrado (`ejercicios.reabrir`) en una sola transacción (§7.1): anula la constancia, deja abierto el
 * período 13, anula la partida de cierre y el traslado y lo deja todo en la auditoría. Solo el último período cerrado:
 * para llegar a un año anterior se reabre mes a mes.
 */
export class ReabrirEjercicio {
  private readonly partidas: PartidasDelEjercicio;

  constructor(private readonly dependencias: DependenciasDeEjercicios) {
    this.partidas = new PartidasDelEjercicio(dependencias);
  }

  /**
   * @throws MotivoDeReaperturaRequerido, EjercicioNoEstaCerrado, PeriodoDefinitivo, SoloSeReabreElUltimo,
   * PeriodoContableCerrado si el período del traslado está cerrado.
   */
  async ejecutar(operador: Operador, ejercicio: number, pedido: PedidoDeReapertura): Promise<EjercicioReabiertoDto> {
    const motivo = pedido.motivo?.trim() ?? '';
    if (!motivo || motivo.length > MAXIMO_DEL_MOTIVO) throw new MotivoDeReaperturaRequerido();
    const { unidadDeTrabajo, inicios, constancias } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await inicios.bloquearContabilizacion();
      const clave = { ejercicio, mes: MES_DE_CIERRE };
      const bloqueado = await this.exigirReabrible(clave);
      const constancia = await constancias.vigente(ejercicio);
      const reversas = await this.reversas(ejercicio, pedido);
      const anuladas = await this.reabrir(operador, { clave, constancia, motivo }, bloqueado);
      return { ejercicio, partidasAnuladas: anuladas, reversasEnAjustes: reversas };
    });
  }

  private async exigirReabrible(clave: ClaveDePeriodo): Promise<PeriodoBloqueado> {
    const { periodos } = this.dependencias;
    const bloqueado = await periodos.bloquear(clave);
    if (!bloqueado || bloqueado.periodo.estaAbierto) throw new EjercicioNoEstaCerrado(clave.ejercicio);
    bloqueado.periodo.exigirReabrible();
    const ultimo = await periodos.ultimoNoAbierto();
    if (ultimo && (ultimo.ejercicio !== clave.ejercicio || ultimo.mes !== clave.mes))
      throw new SoloSeReabreElUltimo(etiquetaDeClave(ultimo));
    return bloqueado;
  }

  /** Las de hechos del año que quedaron como ajustes del siguiente: si se corrige el año, contarían dos veces (M4). */
  private async reversas(
    ejercicio: number,
    { veCifras, vePartidas }: PedidoDeReapertura,
  ): Promise<ReversaDelEjercicioDto[]> {
    const { enlaces, delEjercicio } = this.dependencias;
    const ajustes = await enlaces.cuentaDe('ajustes_de_ejercicios_anteriores', null);
    const encontradas = await delEjercicio.reversasEnAjustes(ejercicio, ajustes);
    return encontradas.map(({ id, numero, fecha, glosa, totalCentavos }) => ({
      partidaId: id,
      numero,
      fecha,
      glosa: vePartidas ? glosa : null,
      total: veCifras ? deCentavos(totalCentavos) : null,
    }));
  }

  private async reabrir(operador: Operador, datos: Reapertura, bloqueado: PeriodoBloqueado): Promise<string[]> {
    const { periodos, saldos, diario, constancias } = this.dependencias;
    const { clave, constancia, motivo } = datos;
    if (constancia) await constancias.anular(constancia.id, { usuarioId: operador.usuarioId, motivo });
    const guardados = await saldos.obtener(clave);
    await saldos.borrar(clave);
    const numerosQuitados = await diario.quitarNumeros(clave);
    await periodos.marcarReabierto(clave);
    const anuladas = await this.anularPartidas(operador, datos);
    await this.auditar(operador, datos, {
      ...delCierre(bloqueado.constancia),
      saldos: saldosParaAuditoria(guardados),
      numerosDeDiarioQuitados: numerosQuitados,
      partidasAnuladas: anuladas,
    });
    return anuladas;
  }

  /** Las que cita la constancia y cualquier otra de cierre contabilizada del año. */
  private async anularPartidas(operador: Operador, { clave, constancia, motivo }: Reapertura): Promise<string[]> {
    const cierres = await this.dependencias.delEjercicio.cierresContabilizados(clave.ejercicio);
    const citadas = [constancia?.partidaDeCierreId, constancia?.partidaDeTrasladoId].filter((id) => !!id) as string[];
    const ids = [...new Set([...citadas, ...cierres])];
    for (const id of ids) await this.partidas.anular(operador, id, motivo);
    return ids;
  }

  private auditar(
    operador: Operador,
    { clave, constancia, motivo }: Reapertura,
    loReabierto: Record<string, unknown>,
  ): Promise<void> {
    return this.dependencias.auditoria.registrar({
      recurso: RECURSO_DE_PERIODOS,
      registroId: `${operador.empresaId}:${etiquetaDeClave(clave)}`,
      accion: 'reabrir',
      anterior: { periodo: etiquetaDeClave(clave), constancia, ...loReabierto },
      motivo,
    });
  }
}
