import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { DescuentoProgramado, type UbicacionDeDescuento } from '../../../dominio/descuento-programado.js';
import { TrabajadorSinCondicionParaElDescuento } from '../../../dominio/errores-de-descuento.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import { ubicacionDelEmbargo } from './ubicacion-del-embargo.js';
import { avisosDelEmbargo } from './avisos-del-embargo.js';
import {
  proyectarDescuento,
  type DescuentoDto,
  type SolicitudDeDescuento,
  type VistaDeDescuentos,
} from '../../dto/descuento.dto.js';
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
  DependenciasDeEventosDeAnticipos & { politicas: Pick<PoliticasDeAnticipos, 'periodosMinimos'>; reloj: Reloj };

/** El descuento creado y, si hace falta, lo que quien lo registra debe tener presente. */
export type DescuentoCreado = DescuentoDto & { advertencias?: AvisoDePago[] };

export class CrearDescuento {
  constructor(private readonly dependencias: DependenciasDeCreacionDeDescuentos) {}

  /**
   * Registra un descuento programado (embargo, anticipo ya entregado, préstamo de tercero, cuota sindical u otro
   * voluntario). La localidad y el grupo salen de la condición de la persona en la fecha de inicio. Queda en la auditoría.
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
    await publicarAnticipoYaEntregado(this.dependencias, { operador, creado });
    const proyectado = proyectarDescuento(creado, vista);
    return avisos.length === 0 ? proyectado : { ...proyectado, advertencias: avisos };
  }

  /** El descuento por crear: concepto elegido, ubicación de la persona y beneficiario existente. */
  private async armar(
    operador: Operador,
    { solicitud, hoy }: { solicitud: SolicitudDeDescuento; hoy: string },
  ): Promise<DescuentoProgramado> {
    const { consultas } = this.dependencias;
    const conceptoId = await conceptoDelDescuento(consultas, solicitud);
    const ubicacion = await this.ubicar(solicitud, hoy);
    if (solicitud.beneficiarioTerceroId && !(await consultas.terceroExiste(solicitud.beneficiarioTerceroId))) {
      throw new RecursoNoEncontrado('El beneficiario');
    }
    const periodos =
      solicitud.clase === 'anticipo' ? await this.dependencias.politicas.periodosMinimos(operador) : null;
    return DescuentoProgramado.crear(Identificador.desde(operador.empresaId), {
      datos: datosDeDescuento(solicitud, conceptoId, periodos),
      ubicacion,
    });
  }

  /** Un embargo se ubica según sus finiquitos; lo demás, solo con la condición vigente en la fecha de inicio. */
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
    const ubicacion = await consultas.ubicacionDelTrabajador(trabajadorId, fechaDeInicio);
    if (ubicacion === null) throw new TrabajadorSinCondicionParaElDescuento();
    return ubicacion;
  }
}
