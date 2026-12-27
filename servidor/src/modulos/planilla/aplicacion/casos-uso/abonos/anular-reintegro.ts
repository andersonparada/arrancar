import type { AnulacionContable } from '../../../../core/contratos/planilla.contratos.js';
import { RecursoEnUso, RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ReglaDeNegocioInfringida } from '../../../../core/compartido/dominio/errores.js';
import type { AbonoRegistrado } from '../../../dominio/abonos/abono.js';
import {
  AbonoYaAnulado,
  ReintegroInvalido,
  ReintegroSinReversaEnBancos,
} from '../../../dominio/abonos/errores-de-abono.js';
import { esEmbargo } from '../../../dominio/datos-de-descuento.js';
import { motivoValido } from '../../../dominio/motivos-de-planilla.js';
import { aAbonoDto } from '../../dto/abono.dto.js';
import { esVisible, type DescuentoDto, type VistaDeDescuentos } from '../../dto/descuento.dto.js';
import {
  descuentoBloqueado,
  exigirPermisosDeEscritura,
  RECURSO_DE_DESCUENTOS,
} from '../descuentos/dependencias-de-descuentos.js';
import { fechaDeOperacion } from '../pagos/dependencias-de-pagos.js';
import type { DependenciasDeReintegros } from './dependencias-de-abonos.js';
import { ajustarElCierre } from './ajustar-el-cierre.js';
import { avisosDeLoDeMas, exigirReintegroAnulable } from './revisar-anulacion-de-reintegro.js';
import { publicarReintegroAnulado } from './eventos-de-abonos.js';

type Datos = { descuentoId: string; reintegroId: string; motivo: string; vista: VistaDeDescuentos };

/** Lo escrito sobre un embargo no sale de Planilla: Bancos recibe un motivo neutro (§43.6). */
const motivoParaBancos = (antes: DescuentoDto, motivo: string): string =>
  esEmbargo(antes.clase) ? 'Anulación de un reintegro' : motivo;

/** Sin inverso de Bancos el reintegro «nunca salió»: su anulación queda el día del pago. */
function fechaContable(reintegro: AbonoRegistrado, anulacion: AnulacionContable): string {
  if (anulacion.anulacionEnBancos !== 'sin_inverso') return anulacion.fechaDeAnulacion;
  return reintegro.fechaDePago ?? reintegro.fecha;
}

export class AnularReintegro {
  constructor(private readonly dependencias: DependenciasDeReintegros) {}

  /**
   * Anula un reintegro vigente, con su motivo: el saldo vuelve a bajar, sin reabrir el descuento. El que iba con la
   * planilla retira su novedad (una planilla ya calculada debe volver a calcularse) y el de Bancos anula su movimiento.
   * Queda en la auditoría como `anular`, publica `planilla.reintegro_anulado` y avisa si queda dinero sin devolver.
   * @throws ReintegroInvalido si falta el motivo; MontosSinPermiso, RecursoNoEncontrado, AbonoYaAnulado,
   *   ReintegroDeDescuentoAnulado, ReintegroYaCondonado, ReintegroYaPagado, ReintegroSinReversaEnBancos y
   *   PeriodoContableCerrado.
   */
  ejecutar(operador: Operador, datos: Datos) {
    exigirPermisosDeEscritura(datos.vista, false);
    const motivo = motivoValido(datos.motivo);
    if (motivo === null) throw new ReintegroInvalido('Escriba el motivo (de 10 a 300 caracteres).');
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.anular(operador, { ...datos, motivo }));
  }

  private async anular(operador: Operador, { descuentoId, reintegroId, motivo, vista }: Datos) {
    const { descuentos, consultas, abonos } = this.dependencias;
    const descuento = await descuentoBloqueado(descuentos, descuentoId);
    const antes = await consultas.obtener(descuentoId);
    const reintegro = await abonos.bloquear(reintegroId);
    const ajeno = reintegro?.descuentoId !== descuentoId || reintegro.tipo !== 'reintegro';
    if (reintegro === null || ajeno || !esVisible(antes, vista)) throw new RecursoNoEncontrado('El reintegro');
    if (reintegro.estado === 'anulado') throw new AbonoYaAnulado();
    await exigirReintegroAnulable(this.dependencias, { descuento: antes, reintegro });
    const fecha = await fechaDeOperacion(this.dependencias, operador, null);
    const paraBancos = motivoParaBancos(antes, motivo);
    const anulacion = await this.deshacerElPago(operador, { reintegro, motivo: paraBancos, fecha });
    // La fecha guardada es la contable, la misma que queda en el banco y en la partida (A4).
    const guardada = fechaContable(reintegro, anulacion);
    await abonos.anular(reintegroId, { fecha: guardada, motivo });
    await this.guardar(descuento, antes);
    await this.dejarRastro(operador, { antes, reintegro, motivo, anulacion });
    const advertencias = avisosDeLoDeMas(await consultas.obtener(descuentoId), reintegro);
    const anulado = aAbonoDto({
      ...reintegro,
      estado: 'anulado',
      fechaDeAnulacion: guardada,
      motivoDeAnulacion: motivo,
    });
    return { ...anulado, advertencias };
  }

  /** Guardar la orden obliga a recalcular sus planillas; lo anulado puede dejarla cubierta otra vez. */
  private async guardar(descuento: Awaited<ReturnType<typeof descuentoBloqueado>>, antes: DescuentoDto) {
    await this.dependencias.descuentos.guardar(descuento);
    await ajustarElCierre(this.dependencias, antes);
  }

  /** La auditoría del descuento y, si se llegó a informar a Contabilidad, el evento de la reversa. */
  private async dejarRastro(
    operador: Operador,
    datos: { antes: DescuentoDto; reintegro: AbonoRegistrado; motivo: string; anulacion: AnulacionContable },
  ): Promise<void> {
    const { antes, reintegro, motivo, anulacion } = datos;
    const entrada = { recurso: RECURSO_DE_DESCUENTOS, registroId: antes.id, motivo };
    const anterior = { reintegro: aAbonoDto(reintegro) };
    await this.dependencias.auditoria.registrar({ ...entrada, accion: 'anular', anterior });
    // El que estaba por pagar nunca se informó a Contabilidad: no hay nada que reversar.
    if (reintegro.estado === 'por_pagar') return;
    const evento = { operador, descuento: antes, movimiento: reintegro, ...anulacion };
    await publicarReintegroAnulado(this.dependencias, evento);
  }

  /** @returns la fecha contable de la reversa (la del inverso de Bancos o la de hoy) y cómo lo anuló Bancos. */
  private async deshacerElPago(
    operador: Operador,
    datos: { reintegro: AbonoRegistrado; motivo: string; fecha: string },
  ): Promise<AnulacionContable> {
    const { reintegro, motivo, fecha } = datos;
    const { novedadesDeDescuentos, bancos } = this.dependencias;
    if (reintegro.novedadId !== null) await novedadesDeDescuentos.retirar(reintegro.novedadId);
    if (reintegro.movimientoId === null) return { fechaDeAnulacion: fecha, anulacionEnBancos: null };
    try {
      const orden = { documentoId: reintegro.id, movimientoId: reintegro.movimientoId, motivo, fecha };
      const { forma, fechaDelInverso } = await bancos.anularMovimiento(operador, orden);
      return { fechaDeAnulacion: fechaDelInverso ?? fecha, anulacionEnBancos: forma };
    } catch (error) {
      if (error instanceof ReglaDeNegocioInfringida || error instanceof RecursoEnUso) {
        throw new ReintegroSinReversaEnBancos(error.message);
      }
      throw error;
    }
  }
}
