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
import { avisosDeLoDeMas, exigirReintegroAnulable } from './revisar-anulacion-de-reintegro.js';
import { publicarReintegroAnulado } from './eventos-de-abonos.js';

type Datos = { descuentoId: string; reintegroId: string; motivo: string; vista: VistaDeDescuentos };

/** Lo escrito sobre un embargo no sale de Planilla: Bancos recibe un motivo neutro (§43.6). */
const motivoParaBancos = (antes: DescuentoDto, motivo: string): string =>
  esEmbargo(antes.clase) ? 'Anulación de un reintegro' : motivo;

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
    const { descuentos, consultas, abonos, auditoria } = this.dependencias;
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
    await abonos.anular(reintegroId, { fecha, motivo });
    await descuentos.guardar(descuento);
    const entrada = { recurso: RECURSO_DE_DESCUENTOS, registroId: descuentoId, motivo };
    await auditoria.registrar({ ...entrada, accion: 'anular', anterior: { reintegro: aAbonoDto(reintegro) } });
    // El que estaba por pagar nunca se informó a Contabilidad: no hay nada que reversar.
    if (reintegro.estado !== 'por_pagar') {
      const evento = { operador, descuento: antes, movimiento: reintegro, ...anulacion };
      await publicarReintegroAnulado(this.dependencias, evento);
    }
    const advertencias = avisosDeLoDeMas(await consultas.obtener(descuentoId), reintegro);
    const anulado = aAbonoDto({ ...reintegro, estado: 'anulado', fechaDeAnulacion: fecha, motivoDeAnulacion: motivo });
    return { ...anulado, advertencias };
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
