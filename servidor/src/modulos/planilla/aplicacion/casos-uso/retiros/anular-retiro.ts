import type { AnulacionContable } from '../../../../core/contratos/planilla.contratos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  exigirNoAntesDeSusPagos,
  ultimaAnulacionEnOtroMes,
} from '../../../../core/compartido/dominio/anulaciones-encadenadas.js';
import type { RetiroDePlanilla } from '../../../dominio/pagos/datos-de-pago.js';
import { RetiroAnulado } from '../../../dominio/pagos/eventos-de-pago.js';
import { exigirMotivoDePago } from '../../../dominio/pagos/reglas-de-pago.js';
import { exigirRetiroAbierto, exigirRetiroSinPagos } from '../../../dominio/pagos/reglas-de-retiro.js';
import { exigirQuienPuedeAnularRetiro } from '../../../dominio/pagos/reglas-de-separacion.js';
import { datosDelEventoDeRetiro } from './datos-del-evento-de-retiro.js';
import type { RetiroDto } from '../../dto/pago.dto.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
import {
  exigirMontosParaPagar,
  fechaDeOperacion,
  RECURSO_DE_RETIROS,
  retiroParaModificar,
  type DependenciasDePagos,
} from '../pagos/dependencias-de-pagos.js';
import { fichaDelRetiro, fichaDelRetiroPorId } from '../pagos/ficha-del-pago.js';
import { conflictoDelOperador, dejarRastroDeSeparacion, separacionDelRetiro } from './separacion-del-retiro.js';

export interface SolicitudDeAnulacionDeRetiro {
  motivo: string;
  /** `AAAA-MM-DD`: la fecha contable de la anulación; hoy si falta. */
  fecha?: string | null;
}

/**
 * Anula un retiro abierto y sin pagos vigentes (`planilla.pagos.anular`; con `planilla.retiros.separacion_de_funciones` en `bloquear`, o si Bancos aplica su aprobación, quien anula no es el custodio ni quien abrió el retiro con nota de débito: S1, S16): ordena a Bancos anular el cheque o la nota (a la
 * antigua o con inverso; si Bancos lanza, nada cambia) y lo deja `anulado` con su fecha contable. Audita `anular` con el
 * retiro como estaba y publica `planilla.retiro_anulado` en la misma transacción.
 */
export class AnularRetiro {
  constructor(private readonly dependencias: DependenciasDePagos) {}

  /**
   * @throws MontosSinPermiso, MotivoDePagoInvalido, RecursoNoEncontrado, RetiroNoAbierto, CustodioNoAnulaRetiro, QuienAbrioNoAnulaRetiro, RetiroConPagos,
   *   FechaDePagoInvalida, PeriodoContableCerrado y lo que rechace Bancos.
   */
  ejecutar(
    operador: Operador,
    datos: { retiroId: string; solicitud: SolicitudDeAnulacionDeRetiro; vista: VistaDeMontos },
  ): Promise<RetiroDto> {
    exigirMontosParaPagar(datos.vista);
    const motivo = exigirMotivoDePago(datos.solicitud.motivo);
    const { retiroId, solicitud, vista } = datos;
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const retiro = await retiroParaModificar(this.dependencias.retiros, retiroId);
      exigirRetiroAbierto(retiro);
      const conflicto = await this.exigirQuienPuedeAnular(operador, retiro);
      const pagos = await this.dependencias.consultas.listar({ retiroId, estado: 'vigente' });
      const anticipos = await this.dependencias.consultas.anticiposDelRetiro(retiroId);
      exigirRetiroSinPagos(pagos.length + (anticipos > 0 ? 1 : 0));
      const fecha = await fechaDeOperacion(this.dependencias, operador, solicitud.fecha);
      const antes = await fichaDelRetiro(this.dependencias, retiro, { vista });
      const anulacion = await this.anularEnBancos(operador, { retiro, motivo, fecha });
      await this.dependencias.retiros.anular(retiro.id, { fecha: anulacion.fechaDeAnulacion, motivo });
      await this.dejarRastro(operador, { retiro, antes, motivo, anulacion });
      const avisos = await dejarRastroDeSeparacion(this.dependencias, { retiro, conflicto, motivo });
      return fichaDelRetiroPorId(this.dependencias, retiroId, { vista, avisos });
    });
  }

  /** Devuelve el conflicto que se permite con `avisar`. */
  private async exigirQuienPuedeAnular(operador: Operador, retiro: RetiroDePlanilla) {
    const conflicto = conflictoDelOperador(operador, retiro);
    const separacion =
      conflicto === null ? 'bloquear' : await separacionDelRetiro(this.dependencias, { operador, retiro });
    return exigirQuienPuedeAnularRetiro({ conflicto, separacion });
  }

  /** Ordena a Bancos anular el cheque o la nota; la fecha contable es la del inverso si lo hubo. */
  private async anularEnBancos(
    operador: Operador,
    datos: { retiro: RetiroDePlanilla; motivo: string; fecha: string },
  ): Promise<AnulacionContable> {
    const { retiro, motivo, fecha } = datos;
    const encadenado = await this.encadenadoConOtroMes(retiro.id, fecha);
    const hecha = await this.dependencias.bancos.anularMovimiento(operador, {
      documentoId: retiro.id,
      movimientoId: retiro.movimientoId,
      motivo: `Anulado desde Planilla: ${motivo}`,
      fecha,
      ...encadenado,
    });
    return { fechaDeAnulacion: hecha.fechaDelInverso ?? fecha, anulacionEnBancos: hecha.forma };
  }

  /** Con un pago ya deshecho en otro mes, el retiro lleva inverso, en `fecha`, y no antes que ese pago (PL-CHQ-b). */
  private async encadenadoConOtroMes(retiroId: string, fecha: string): Promise<{ conInverso?: true }> {
    const anulados = await this.dependencias.consultas.listar({ retiroId, estado: 'anulado' });
    const ultima = ultimaAnulacionEnOtroMes(anulados);
    if (ultima === null) return {};
    exigirNoAntesDeSusPagos(fecha, ultima);
    return { conInverso: true };
  }

  private async dejarRastro(
    operador: Operador,
    datos: { retiro: RetiroDePlanilla; antes: RetiroDto; motivo: string; anulacion: AnulacionContable },
  ): Promise<void> {
    const { retiro, antes, motivo, anulacion } = datos;
    const { auditoria, eventos } = this.dependencias;
    const registro = { recurso: RECURSO_DE_RETIROS, registroId: retiro.id };
    await auditoria.registrar({ ...registro, accion: 'anular', anterior: antes, motivo });
    const base = await datosDelEventoDeRetiro(this.dependencias, { operador, retiro, fecha: retiro.fecha });
    const datosDelEvento = { ...base, ...anulacion };
    await eventos.publicar([new RetiroAnulado(datosDelEvento)]);
  }
}
