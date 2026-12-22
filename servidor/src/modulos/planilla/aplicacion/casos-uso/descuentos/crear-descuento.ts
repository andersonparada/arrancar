import { avisoDeDocumentoRepetido } from './avisos-de-documento.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { DescuentoProgramado, type UbicacionDeDescuento } from '../../../dominio/descuento-programado.js';
import { llevaPlazoMinimo } from '../../../dominio/plazo-del-descuento.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import { ubicacionDelDescuento, ubicacionDelEmbargo } from './ubicacion-del-descuento.js';
import { avisosDelEmbargo } from './avisos-del-embargo.js';
import {
  proyectarDescuento,
  type DescuentoDto,
  type SolicitudDeDescuento,
  type VistaDeDescuentos,
} from '../../dto/descuento.dto.js';
import { avisoDeInicioLejano, exigirValesActivados } from './avisos-de-descuento.js';
import { informarDeudaPorDanos, type DependenciasDeDeudaPorDanos } from './deuda-por-danos.js';
import { publicarAnticipoYaEntregado, type DependenciasDeEventosDeAnticipos } from './eventos-de-anticipos.js';
import type { PoliticasDeAnticipos } from '../../puertos/puertos-de-descuentos.js';
import {
  conceptoDelDescuento,
  datosDeDescuento,
  esEmbargo,
  exigirBeneficiarioDelEmbargo,
  exigirPermisosDeEscritura,
  RECURSO_DE_DESCUENTOS,
  type DependenciasDeDescuentos,
} from './dependencias-de-descuentos.js';

/**
 * Lo que crear un descuento necesita además de lo común: informar a Contabilidad los anticipos que ya estaban entregados y
 * la política de los anticipos (períodos mínimos del plan).
 */
export type DependenciasDeCreacionDeDescuentos = DependenciasDeDescuentos &
  DependenciasDeEventosDeAnticipos &
  DependenciasDeDeudaPorDanos & {
    politicas: Pick<PoliticasDeAnticipos, 'periodosMinimos' | 'diasDeInicioLejano' | 'valesDelPeriodo'>;
    reloj: Reloj;
  };

/** El descuento creado y, si hace falta, lo que quien lo registra debe tener presente. */
export type DescuentoCreado = DescuentoDto & { advertencias: AvisoDePago[] };

export class CrearDescuento {
  constructor(private readonly dependencias: DependenciasDeCreacionDeDescuentos) {}

  /**
   * Registra un descuento programado (embargo, anticipo ya entregado, préstamo de tercero, cuota sindical u otro
   * voluntario). La localidad y el grupo salen de la ficha de la persona. Queda en la auditoría.
   * @throws MontosSinPermiso, EmbargosSinPermiso, EmbargoSinBeneficiario (todo embargo nuevo lo exige), ConceptoNoSirveParaElDescuento, TrabajadorSinCondicionParaElDescuento,
   *   RecursoNoEncontrado (persona o beneficiario), DescuentoInvalido o DescuentoSinAutorizacion.
   */
  ejecutar(
    operador: Operador,
    datos: { solicitud: SolicitudDeDescuento; vista: VistaDeDescuentos },
  ): Promise<DescuentoCreado> {
    const { solicitud, vista } = datos;
    exigirPermisosDeEscritura(vista, esEmbargo(solicitud.clase));
    exigirBeneficiarioDelEmbargo(solicitud);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.registrar(operador, datos));
  }

  private async registrar(
    operador: Operador,
    { solicitud, vista }: { solicitud: SolicitudDeDescuento; vista: VistaDeDescuentos },
  ): Promise<DescuentoCreado> {
    const { descuentos, consultas, auditoria, reloj } = this.dependencias;
    const hoy = await reloj.hoy(operador);
    const descuento = await this.armar(operador, { solicitud, hoy });
    await descuentos.agregar(descuento);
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
    const lejano = await avisoDeInicioLejano(this.dependencias, operador, creado.fechaDeInicio);
    const repetido = await avisoDeDocumentoRepetido(consultas, creado);
    return { ...proyectarDescuento(creado, vista), advertencias: [...avisos, ...lejano, ...repetido] };
  }

  /** Lo que Contabilidad debe saber: el anticipo ya entregado y la deuda por daños. */
  private async informar(operador: Operador, creado: DescuentoDto): Promise<void> {
    await publicarAnticipoYaEntregado(this.dependencias, { operador, creado });
    const montoCentavos = aCentavos(creado.montoTotal ?? '0');
    await informarDeudaPorDanos(this.dependencias, { operador, descuento: creado, montoCentavos });
  }

  /** El descuento por crear: concepto elegido, ubicación de la persona y beneficiario existente. */
  private async armar(
    operador: Operador,
    { solicitud, hoy }: { solicitud: SolicitudDeDescuento; hoy: string },
  ): Promise<DescuentoProgramado> {
    const { consultas, politicas } = this.dependencias;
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
