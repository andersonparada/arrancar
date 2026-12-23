import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  exigirCifrasVigentes,
  exigirMesCerrado,
  exigirNumeroDePlanillaIgss,
  exigirPresentable,
} from '../../../dominio/declaraciones/reglas-de-declaracion.js';
import { exigirFechaDePago } from '../../../dominio/pagos/reglas-de-pago.js';
import type { DeclaracionDeIgss } from '../../../dominio/declaraciones/datos-de-declaracion.js';
import type { DeclaracionDto } from '../../dto/declaracion.dto.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
import { exigirMontosParaPagar } from '../pagos/dependencias-de-pagos.js';
import { RECURSO_DE_DECLARACIONES, type DependenciasDeDeclaraciones } from './dependencias-de-declaraciones.js';
import { declaracionParaActuar } from './alcance-de-declaraciones.js';
import { fichaDeLaDeclaracion, fichaDeLaDeclaracionPorId } from './ficha-de-la-declaracion.js';

export interface SolicitudDePresentacion {
  /** El número que el IGSS dio a la planilla presentada (a mano en la fase 1). */
  numeroDePlanillaIgss: string;
  /** `AAAA-MM-DD`: hoy si falta; nunca futura. */
  fecha?: string | null;
  observaciones?: string | null;
}

/**
 * Marca la declaración como presentada al IGSS, con el número de su planilla. Antes vuelve a sumar las planillas del mes:
 * si cambiaron desde que se preparó, hay que prepararla otra vez. Presentada, el mes queda bloqueado: no se aprueban ni
 * se anulan planillas con ese mes de seguridad social. El IGSS recibe el mes calendario vencido: ni hoy ni la fecha de
 * presentación pueden ser anteriores al primer día del mes siguiente (`mes_no_cerrado`). Audita `autorizar` con la declaración como estaba.
 */
export class MarcarPresentada {
  constructor(private readonly dependencias: DependenciasDeDeclaraciones) {}

  /**
   * @throws MontosSinPermiso, RecursoNoEncontrado, DeclaracionEnOtroEstado, NumeroDePlanillaIgssInvalido,
   *   FechaDePagoInvalida, DeclaracionDesactualizada, MesNoCerrado
   */
  ejecutar(
    operador: Operador,
    datos: { declaracionId: string; solicitud: SolicitudDePresentacion; vista: VistaDeMontos },
  ): Promise<DeclaracionDto> {
    exigirMontosParaPagar(datos.vista);
    const { solicitud, vista } = datos;
    const numero = exigirNumeroDePlanillaIgss(solicitud.numeroDePlanillaIgss);
    const { unidadDeTrabajo } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const declaracion = await declaracionParaActuar(this.dependencias, operador, datos.declaracionId);
      const fecha = await this.exigirPresentable(operador, declaracion, solicitud.fecha);
      await this.presentar({ declaracion, solicitud, fecha, numero, vista });
      return fichaDeLaDeclaracionPorId(this.dependencias, declaracion.id, { vista });
    });
  }

  /** Preparada, con el mes cerrado, las cifras de hoy iguales a las preparadas y una fecha que no sea futura. */
  private async exigirPresentable(
    operador: Operador,
    declaracion: DeclaracionDeIgss,
    fecha: string | null | undefined,
  ): Promise<string> {
    exigirPresentable(declaracion);
    const hoy = await this.dependencias.reloj.hoy(operador);
    const elegida = fecha ?? hoy;
    exigirMesCerrado(declaracion.mes, { hoy, fecha: elegida });
    exigirCifrasVigentes(declaracion, await this.dependencias.consultas.resumenDelMes(declaracion.mes));
    exigirFechaDePago(elegida, hoy);
    return elegida;
  }

  /** Marca la presentación y deja la auditoría `autorizar` con la declaración como estaba. */
  private async presentar(datos: {
    declaracion: DeclaracionDeIgss;
    solicitud: SolicitudDePresentacion;
    fecha: string;
    numero: string;
    vista: VistaDeMontos;
  }): Promise<void> {
    const { declaracion, solicitud, fecha, numero, vista } = datos;
    const antes = await fichaDeLaDeclaracion(this.dependencias, declaracion, { vista });
    await this.dependencias.declaraciones.presentar(declaracion.id, {
      numeroDePlanillaIgss: numero,
      fecha,
      observaciones: solicitud.observaciones?.trim() || null,
    });
    await this.dependencias.auditoria.registrar({
      recurso: RECURSO_DE_DECLARACIONES,
      registroId: declaracion.id,
      accion: 'autorizar',
      anterior: antes,
    });
  }
}
