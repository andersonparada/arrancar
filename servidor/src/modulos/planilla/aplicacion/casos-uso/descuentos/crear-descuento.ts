import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { DescuentoProgramado } from '../../../dominio/descuento-programado.js';
import { TrabajadorSinCondicionParaElDescuento } from '../../../dominio/errores-de-descuento.js';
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
  DependenciasDeEventosDeAnticipos & { politicas: Pick<PoliticasDeAnticipos, 'periodosMinimos'> };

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
  ): Promise<DescuentoDto> {
    const { solicitud, vista } = datos;
    exigirPermisosDeEscritura(vista, esEmbargo(solicitud.clase));
    exigirBeneficiarioDelEmbargo(solicitud);
    const { unidadDeTrabajo, descuentos, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const descuento = await this.armar(operador, solicitud);
      await descuentos.agregar(descuento);
      const creado = await consultas.obtener(descuento.id.valor);
      await auditoria.registrar({
        recurso: RECURSO_DE_DESCUENTOS,
        registroId: creado.id,
        accion: 'crear',
        anterior: creado,
      });
      await publicarAnticipoYaEntregado(this.dependencias, { operador, creado });
      return proyectarDescuento(creado, vista);
    });
  }

  /** El descuento por crear: concepto elegido, ubicación de la persona en la fecha de inicio y beneficiario existente. */
  private async armar(operador: Operador, solicitud: SolicitudDeDescuento): Promise<DescuentoProgramado> {
    const { consultas } = this.dependencias;
    const conceptoId = await conceptoDelDescuento(consultas, solicitud);
    const ubicacion = await consultas.ubicacionDelTrabajador(solicitud.trabajadorId, solicitud.fechaDeInicio);
    if (ubicacion === null) throw new TrabajadorSinCondicionParaElDescuento();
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
}
