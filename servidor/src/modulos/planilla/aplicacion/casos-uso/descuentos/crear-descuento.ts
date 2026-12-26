import { avisoDeDocumentoRepetido } from './avisos-de-documento.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { DescuentoProgramado, type UbicacionDeDescuento } from '../../../dominio/descuento-programado.js';
import { llevaPlazoMinimo } from '../../../dominio/plazo-del-descuento.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import type { SolicitudesDeEmbargo } from '../embargos/solicitudes-de-embargo.js';
import { ubicacionDelDescuento, ubicacionDelEmbargo } from './ubicacion-del-descuento.js';
import { avisosDelEmbargo } from './avisos-del-embargo.js';
import { conSuContinuacion, type ConContinuacion } from './con-su-continuacion.js';
import { oficioDelEmbargo } from './oficio-del-embargo.js';
import type { RepositorioDeOrdenesDeEmbargo } from '../../puertos/puertos-de-ordenes.js';
import {
  proyectarDescuento,
  type DescuentoDto,
  type SolicitudDeDescuento,
  type VistaDeDescuentos,
} from '../../dto/descuento.dto.js';
import { avisoDeInicioLejano, exigirValesActivados } from './avisos-de-descuento.js';
import { informarDeudaPorDanos, type DependenciasDeDeudaPorDanos } from './deuda-por-danos.js';
import { AVISO_DE_CARGA_INICIAL, entregaAnteriorDe } from './carga-inicial.js';
import type { InicioContable, PoliticasDeAnticipos } from '../../puertos/puertos-de-descuentos.js';
import {
  conceptoDelDescuento,
  datosDeDescuento,
  esEmbargo,
  exigirBeneficiario,
  exigirPermisosDeEscritura,
  RECURSO_DE_DESCUENTOS,
  type DependenciasDeDescuentos,
} from './dependencias-de-descuentos.js';

/**
 * Lo que crear un descuento necesita además de lo común: la política de los anticipos (períodos mínimos del plan), el
 * inicio de la contabilidad (carga de saldos) y lo de las deudas por daños.
 */
export type DependenciasDeCreacionDeDescuentos = DependenciasDeDescuentos &
  DependenciasDeDeudaPorDanos & {
    politicas: Pick<PoliticasDeAnticipos, 'periodosMinimos' | 'diasDeInicioLejano' | 'valesDelPeriodo'>;
    reloj: Reloj;
    inicioContable: InicioContable;
    solicitudes: SolicitudesDeEmbargo;
    ordenes: RepositorioDeOrdenesDeEmbargo;
  };

/** El descuento creado y, si hace falta, lo que quien lo registra debe tener presente. */
export type DescuentoCreado = DescuentoDto & { advertencias: AvisoDePago[] };

export class CrearDescuento {
  constructor(private readonly dependencias: DependenciasDeCreacionDeDescuentos) {}

  /**
   * Registra un descuento programado (embargo, préstamo de tercero, cuota sindical u otro voluntario). Un anticipo ya
   * entregado solo entra como carga de saldos, con la fecha de su entrega (Excel), y no publica salida de dinero. La
   * localidad y el grupo salen de la ficha de la persona. Queda en la auditoría.
   * @throws MontosSinPermiso, EmbargosSinPermiso, EmbargoSinBeneficiario (todo embargo nuevo lo exige), ConceptoNoSirveParaElDescuento, TrabajadorSinCondicionParaElDescuento,
   *   RecursoNoEncontrado (persona o beneficiario), AnticipoSoloDesdeAnticipos, DescuentoInvalido o
   *   DescuentoSinAutorizacion.
   */
  ejecutar(
    operador: Operador,
    datos: { solicitud: SolicitudDeDescuento; vista: VistaDeDescuentos },
  ): Promise<DescuentoCreado> {
    const { solicitud, vista } = datos;
    exigirPermisosDeEscritura(vista, esEmbargo(solicitud.clase));
    exigirBeneficiario(solicitud);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.registrar(operador, datos));
  }

  private async registrar(
    operador: Operador,
    { solicitud: pedida, vista }: { solicitud: SolicitudDeDescuento; vista: VistaDeDescuentos },
  ): Promise<DescuentoCreado> {
    const { consultas, auditoria, reloj, solicitudes, ordenes } = this.dependencias;
    // Antes de mirar las otras órdenes de la persona: quien registra otra a la vez espera aquí.
    if (esEmbargo(pedida.clase)) await solicitudes.reglas.bloquearPersona(pedida.trabajadorId);
    const { solicitud, continuacion } = await conSuContinuacion(ordenes, pedida);
    const hoy = await reloj.hoy(operador);
    const descuento = await this.armar(operador, { solicitud, hoy });
    const porAutorizar = await this.guardar(descuento, { solicitud, continuacion });
    const creado = await consultas.obtener(descuento.id.valor);
    const { avisos, motivo } = await avisosDelEmbargo(consultas, { orden: creado, hoy, revisarFiniquitos: true });
    await auditoria.registrar({
      recurso: RECURSO_DE_DESCUENTOS,
      registroId: creado.id,
      accion: 'crear',
      anterior: creado,
      ...(motivo ? { motivo } : {}),
    });
    await this.informar(operador, creado);
    const otros = await this.otrosAvisos(operador, creado);
    return { ...proyectarDescuento(creado, vista), advertencias: [...porAutorizar, ...avisos, ...otros] };
  }

  private async otrosAvisos(operador: Operador, creado: DescuentoDto): Promise<AvisoDePago[]> {
    const lejano = await avisoDeInicioLejano(this.dependencias, operador, creado.fechaDeInicio);
    const repetido = await avisoDeDocumentoRepetido(this.dependencias.consultas, creado);
    return [...lejano, ...repetido, ...(creado.fechaDeEntregaAnterior ? [AVISO_DE_CARGA_INICIAL] : [])];
  }

  /** El descuento y, en un embargo, su oficio; la fecha de uno anterior a otro la confirma otra persona. */
  private async guardar(descuento: DescuentoProgramado, { solicitud, continuacion }: ConContinuacion) {
    const { descuentos, ordenes, solicitudes } = this.dependencias;
    const oficioHasta = continuacion?.oficioHasta;
    const oficio = await oficioDelEmbargo(ordenes, { descuento, solicitud, oficioHasta });
    await descuentos.agregar(descuento);
    if (oficio === null) return [];
    const { id, empresaId, localidadId, grupoDePagoId } = descuento.instantanea();
    const orden = { empresaId: empresaId.valor, descuentoId: id.valor, localidadId, grupoDePagoId };
    await ordenes.agregar(orden, oficio, continuacion?.ordenOriginalId);
    return solicitudes.altaAnterior(orden);
  }

  /** Lo que Contabilidad debe saber: la deuda por daños. El anticipo cargado como saldo entra en la apertura. */
  private async informar(operador: Operador, creado: DescuentoDto): Promise<void> {
    const montoCentavos = aCentavos(creado.montoTotal ?? '0');
    await informarDeudaPorDanos(this.dependencias, { operador, descuento: creado, montoCentavos });
  }

  /** El descuento por crear: concepto elegido, ubicación de la persona y beneficiario existente. */
  private async armar(
    operador: Operador,
    { solicitud, hoy }: { solicitud: SolicitudDeDescuento; hoy: string },
  ): Promise<DescuentoProgramado> {
    const { consultas, politicas, inicioContable } = this.dependencias;
    const entregaAnterior = await entregaAnteriorDe(inicioContable, { operador, solicitud, hoy });
    await exigirValesActivados(politicas, operador, solicitud.forma === 'vale_del_periodo');
    const conceptoId = await conceptoDelDescuento(consultas, solicitud);
    const ubicacion = await this.ubicar(solicitud, hoy);
    if (solicitud.beneficiarioTerceroId && !(await consultas.terceroExiste(solicitud.beneficiarioTerceroId))) {
      throw new RecursoNoEncontrado('El beneficiario');
    }
    const conPlazo = llevaPlazoMinimo({ clase: solicitud.clase, subtipoDeDeuda: solicitud.subtipoDeDeuda ?? null });
    const periodos = conPlazo ? await politicas.periodosMinimos(operador) : null;
    return DescuentoProgramado.crear(Identificador.desde(operador.empresaId), {
      datos: datosDeDescuento(solicitud, conceptoId, periodos),
      ubicacion,
      entregaAnterior,
    });
  }

  /** Un embargo revisa sus finiquitos; lo demás exige una relación que cubra la fecha de inicio. */
  private async ubicar(solicitud: SolicitudDeDescuento, hoy: string): Promise<UbicacionDeDescuento> {
    const { consultas } = this.dependencias;
    const { trabajadorId, fechaDeInicio, fechaDeNotificacion } = solicitud;
    if (esEmbargo(solicitud.clase)) {
      return ubicacionDelEmbargo(consultas, {
        trabajadorId,
        fechaDeInicio,
        fechaDeNotificacion: fechaDeNotificacion ?? fechaDeInicio,
        hoy,
        descuentoId: null,
      });
    }
    return ubicacionDelDescuento(consultas, { trabajadorId, fecha: fechaDeInicio });
  }
}
