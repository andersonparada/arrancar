import { RecursoEnUso, RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { ReglaDeNegocioInfringida } from '../../../../core/compartido/dominio/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  AbonoDeDescuentoCerrado,
  AbonoInvalido,
  AbonoSinReversaEnBancos,
  AbonoYaAnulado,
  MENSAJE_DE_CIERRE_EN_FINIQUITO,
} from '../../../dominio/abonos/errores-de-abono.js';
import { conflictoAlAnular } from '../../../dominio/abonos/separacion-de-funciones-del-abono.js';
import { motivoValido } from '../../../dominio/motivos-de-planilla.js';
import { esCierreReversible } from '../../../dominio/datos-de-descuento.js';
import type { DescuentoProgramado } from '../../../dominio/descuento-programado.js';
import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import { aAbonoDto } from '../../dto/abono.dto.js';
import type { AbonoRegistrado } from '../../../dominio/abonos/abono.js';
import type { DescuentoDto, VistaDeDescuentos } from '../../dto/descuento.dto.js';
import { fechaDeOperacion } from '../pagos/dependencias-de-pagos.js';
import {
  descuentoBloqueado,
  exigirPermisosDeEscritura,
  RECURSO_DE_DESCUENTOS,
} from '../descuentos/dependencias-de-descuentos.js';
import type { DependenciasDeAbonos } from './dependencias-de-abonos.js';
import { publicarAbonoAnulado } from './eventos-de-abonos.js';
import { aplicarSeparacionDelAbono } from './separacion-del-abono.js';

type Datos = { descuentoId: string; abonoId: string; motivo: string; vista: VistaDeDescuentos };

export class AnularAbono {
  constructor(private readonly dependencias: DependenciasDeAbonos) {}

  /**
   * Anula un abono vigente, con su motivo: el saldo del descuento vuelve a subir. Si ese abono había terminado el
   * descuento, lo reabre en la misma transacción. Queda en la auditoría como `anular` (y `reabrir` si lo reabre), con el
   * abono como estaba. Como el descuento cambia, una planilla calculada debe volver a calcularse.
   * @throws AbonoInvalido si falta el motivo; MontosSinPermiso, RecursoNoEncontrado, AbonoYaAnulado, AbonoDeDescuentoCerrado y PeriodoContableCerrado.
   */
  ejecutar(operador: Operador, datos: Datos) {
    exigirPermisosDeEscritura(datos.vista, false);
    const motivo = motivoValido(datos.motivo);
    if (motivo === null) throw new AbonoInvalido('Escriba el motivo (de 10 a 300 caracteres).');
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.anular(operador, { ...datos, motivo }));
  }

  private async anular(operador: Operador, datos: Datos) {
    const { descuentos, consultas, abonos } = this.dependencias;
    const { descuentoId, abonoId, motivo } = datos;
    const descuento = await descuentoBloqueado(descuentos, descuentoId);
    const abono = await abonos.bloquear(abonoId);
    if (abono === null || abono.descuentoId !== descuentoId || abono.tipo !== 'abono')
      throw new RecursoNoEncontrado('El abono');
    if (abono.estado === 'anulado') throw new AbonoYaAnulado();
    const conflicto = conflictoAlAnular(abono, operador.usuarioId);
    const avisos = await aplicarSeparacionDelAbono(this.dependencias, { operador, descuentoId, conflicto, motivo });
    const antes = await consultas.obtener(descuentoId);
    const reabre = await this.debeReabrir(operador, descuento);
    if (reabre) await this.reabrir(descuento);
    const fecha = await this.anularElAbono(operador, { abono, antes, motivo });
    await descuentos.guardar(descuento);
    await this.dejarRastro({ abono, antes, reabre, motivo });
    const anulado = aAbonoDto({ ...abono, estado: 'anulado', fechaDeAnulacion: fecha, motivoDeAnulacion: motivo });
    const reapertura = reabre ? [avisoDeReapertura(await consultas.obtener(descuentoId))] : [];
    return { ...anulado, advertencias: [...avisos, ...reapertura] };
  }

  /** Revierte el depósito si lo hubo, deja el abono anulado e informa a Contabilidad. @returns la fecha de la anulación. */
  private async anularElAbono(
    operador: Operador,
    datos: { abono: AbonoRegistrado; antes: DescuentoDto; motivo: string },
  ): Promise<string> {
    const { abono, antes, motivo } = datos;
    const fecha = await fechaDeOperacion(this.dependencias, operador, null);
    const fechaContable = await this.revertirElDeposito(operador, { abono, motivo, fecha });
    await this.dependencias.abonos.anular(abono.id, { fecha, motivo });
    const evento = { operador, descuento: antes, movimiento: abono, fechaDeAnulacion: fechaContable };
    await publicarAbonoAnulado(this.dependencias, evento);
    return fecha;
  }

  /**
   * Un abono por depósito anula su nota de crédito en Bancos; si Bancos no puede revertirla (conciliada, período cerrado…), el
   * abono no se anula. @returns la fecha contable de la reversa: la del inverso de Bancos o la de hoy.
   */
  private async revertirElDeposito(
    operador: Operador,
    datos: { abono: AbonoRegistrado; motivo: string; fecha: string },
  ): Promise<string> {
    const { abono, motivo, fecha } = datos;
    if (abono.movimientoId === null) return fecha;
    try {
      const inverso = await this.dependencias.bancos.anularMovimiento(operador, {
        documentoId: abono.id,
        movimientoId: abono.movimientoId,
        motivo,
        fecha,
      });
      return inverso.fechaDelInverso ?? fecha;
    } catch (error) {
      if (error instanceof ReglaDeNegocioInfringida || error instanceof RecursoEnUso) {
        throw new AbonoSinReversaEnBancos(error.message);
      }
      throw error;
    }
  }

  /** `anular` con el abono como estaba y, si reabrió el descuento, `reabrir` con el descuento como estaba. */
  private async dejarRastro(datos: { abono: AbonoRegistrado; antes: DescuentoDto; reabre: boolean; motivo: string }) {
    const { abono, antes, reabre, motivo } = datos;
    const { auditoria } = this.dependencias;
    const entrada = { recurso: RECURSO_DE_DESCUENTOS, registroId: abono.descuentoId, motivo };
    const anterior = { abono: aAbonoDto(abono), saldo: antes.saldo };
    await auditoria.registrar({ ...entrada, accion: 'anular', anterior });
    if (reabre) await auditoria.registrar({ ...entrada, accion: 'reabrir', anterior: antes });
  }

  /**
   * Anular un abono nunca deja saldo positivo en un descuento cerrado sin pasar por un camino registrado (§37.14): solo la
   * causa del cierre decide. Vigente, no se reabre; cerrado por un abono, se reabre; cerrado por una planilla, se reabre o se
   * rechaza según la configuración; cerrado por un finiquito, condonación, anulación o a mano, no se anula.
   */
  private async debeReabrir(operador: Operador, descuento: DescuentoProgramado): Promise<boolean> {
    const { estado, cierre } = descuento.instantanea();
    if (estado === 'vigente') return false;
    if (estado !== 'terminado' || cierre === null || !esCierreReversible(cierre.causa))
      throw new AbonoDeDescuentoCerrado();
    if (cierre.causa === 'abono') return true;
    await this.exigirSinFiniquito(descuento.id.valor);
    const decision = await this.dependencias.politicas.anularAbonoDeDescuentoCubierto(operador);
    if (decision === 'rechazar') throw new AbonoDeDescuentoCerrado();
    return true;
  }

  /** Lo que cerró un finiquito no se reabre por un abono, diga lo que diga la configuración (§37.18, decisión 3). */
  private async exigirSinFiniquito(descuentoId: string): Promise<void> {
    if (await this.dependencias.descuentos.cerradoPorFiniquito(descuentoId))
      throw new AbonoDeDescuentoCerrado(MENSAJE_DE_CIERRE_EN_FINIQUITO);
  }

  private async reabrir(descuento: DescuentoProgramado): Promise<void> {
    descuento.reabrir();
    await this.dependencias.descuentos.guardar(descuento);
  }
}

function avisoDeReapertura(descuento: DescuentoDto): AvisoDePago {
  return {
    codigo: 'descuento_reabierto',
    detalle: `El descuento vuelve a cobrarse: el saldo de Q${descuento.saldo ?? '0.00'} se descontará en las próximas planillas`,
  };
}
