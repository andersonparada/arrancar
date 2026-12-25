import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { cerrarLaBoleta } from '../../../dominio/declaraciones/cierre-de-la-boleta.js';
import {
  exigirCifrasVigentes,
  exigirMesCerrado,
  exigirNumeroDePlanillaIgss,
  exigirPresentable,
  totalDeCuotas,
} from '../../../dominio/declaraciones/reglas-de-declaracion.js';
import { deProduccion, repartirElAjuste } from '../../../dominio/declaraciones/repartir-el-ajuste.js';
import { exigirFechaDePago } from '../../../dominio/pagos/reglas-de-pago.js';
import type { DeclaracionDeIgss } from '../../../dominio/declaraciones/datos-de-declaracion.js';
import type { DeclaracionDto } from '../../dto/declaracion.dto.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
import type { PresentacionPorGuardar } from '../../puertos/puertos-de-declaraciones.js';
import { exigirMontosParaPagar } from '../pagos/dependencias-de-pagos.js';
import { RECURSO_DE_DECLARACIONES, type DependenciasDeDeclaraciones } from './dependencias-de-declaraciones.js';
import { declaracionParaActuar } from './alcance-de-declaraciones.js';
import { ajusteRegistrado } from './eventos-del-ajuste.js';
import { fichaDeLaDeclaracion, fichaDeLaDeclaracionPorId } from './ficha-de-la-declaracion.js';

export interface SolicitudDePresentacion {
  /** El número que el IGSS dio a la planilla presentada (a mano en la fase 1). */
  numeroDePlanillaIgss: string;
  /** `AAAA-MM-DD`: hoy si falta; nunca futura. */
  fecha?: string | null;
  observaciones?: string | null;
  /** El total de la boleta del portal del IGSS, con sus recargos: sin él no se presenta. */
  totalDeLaBoleta: string;
  /** Los recargos que trae la boleta, si trae. */
  recargos?: string | null;
  /** Obligatorio si el ajuste del portal no es el estimado. */
  motivoDelAjuste?: string | null;
}

interface Presentacion {
  operador: Operador;
  declaracion: DeclaracionDeIgss;
  solicitud: SolicitudDePresentacion;
  vista: VistaDeMontos;
  fecha: string;
  numero: string;
}

/**
 * Marca la declaración como presentada al IGSS, con el número de su planilla y el total de la boleta del portal. Antes
 * vuelve a sumar las planillas del mes: si cambiaron desde que se preparó, hay que prepararla otra vez. El ajuste a la
 * cuota mínima es la boleta menos los recargos y las cuatro cuotas: solo aquí se asienta (`planilla.ajuste_minimo_registrado`).
 * Presentada, el mes queda bloqueado: no se aprueban ni se anulan planillas con ese mes de seguridad social. El IGSS
 * recibe el mes calendario vencido: ni hoy ni la fecha de presentación pueden ser anteriores al primer día del mes
 * siguiente (`mes_no_cerrado`). Audita `autorizar` con la declaración como estaba.
 */
export class MarcarPresentada {
  constructor(private readonly dependencias: DependenciasDeDeclaraciones) {}

  /**
   * @throws MontosSinPermiso, RecursoNoEncontrado, DeclaracionEnOtroEstado, NumeroDePlanillaIgssInvalido,
   *   FechaDePagoInvalida, DeclaracionDesactualizada, MesNoCerrado, RecargosInvalidos, BoletaMenorQueLasCuotas,
   *   MotivoDelAjusteRequerido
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
      await this.presentar({ operador, declaracion, solicitud, fecha, numero, vista });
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
    const { reloj, consultas, estimador } = this.dependencias;
    const hoy = await reloj.hoy(operador);
    const elegida = fecha ?? hoy;
    exigirMesCerrado(declaracion.mes, { hoy, fecha: elegida });
    const resumen = await consultas.resumenDelMes(declaracion.mes);
    const { mes } = declaracion;
    const { planillasSinAprobar } = resumen;
    const estimado = await estimador.estimar(operador, { mes, parcial: false, planillasSinAprobar });
    exigirCifrasVigentes(declaracion, resumen, estimado);
    exigirFechaDePago(elegida, hoy);
    return elegida;
  }

  /** Lo que se guarda: la boleta, su ajuste y lo que de él es de producción. */
  private async cerrar({ operador, declaracion, solicitud, fecha, numero }: Presentacion) {
    // Solo se presenta una preparada: su total son las cuatro cuotas.
    const cuotas = totalDeCuotas(declaracion);
    const boleta = aCentavos(solicitud.totalDeLaBoleta);
    const recargos = aCentavos(solicitud.recargos ?? '0');
    const toleranciaCentavos = await this.dependencias.politicas.toleranciaDeRedondeo(operador);
    const estimadoCentavos = declaracion.ajusteEstimadoCentavos;
    const cierre = cerrarLaBoleta({
      ...{ cuotasCentavos: cuotas, estimadoCentavos, toleranciaCentavos },
      ...{ totalCentavos: boleta, recargosCentavos: recargos, motivo: solicitud.motivoDelAjuste ?? null },
    });
    const personas = await this.dependencias.ajustes.deLaDeclaracion(declaracion.id);
    const partes = repartirElAjuste(cierre.ajusteCentavos, personas);
    const guardar: PresentacionPorGuardar = {
      numeroDePlanillaIgss: numero,
      fecha,
      observaciones: solicitud.observaciones?.trim() || null,
      boletaCentavos: boleta,
      recargosCentavos: recargos,
      ajusteCentavos: cierre.ajusteCentavos,
      ajusteDeProduccionCentavos: deProduccion(partes),
      motivoDelAjuste: cierre.motivo,
    };
    return { guardar, partes };
  }

  /** Marca la presentación, asienta el ajuste y deja la auditoría `autorizar` con la declaración como estaba. */
  private async presentar(datos: Presentacion): Promise<void> {
    const { operador, declaracion, vista } = datos;
    const { guardar, partes } = await this.cerrar(datos);
    const antes = await fichaDeLaDeclaracion(this.dependencias, declaracion, { vista });
    await this.dependencias.declaraciones.presentar(declaracion.id, guardar);
    await this.dependencias.auditoria.registrar({
      recurso: RECURSO_DE_DECLARACIONES,
      registroId: declaracion.id,
      accion: 'autorizar',
      anterior: antes,
    });
    if (partes.length > 0) {
      await this.dependencias.eventos.publicar([ajusteRegistrado(operador, declaracion, partes)]);
    }
  }
}
