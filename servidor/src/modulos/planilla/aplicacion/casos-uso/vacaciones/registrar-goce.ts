import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { PagoDeVacaciones } from '../../../dominio/datos-de-novedad.js';
import { Novedad } from '../../../dominio/novedad.js';
import { exigirGoceRegistrable } from '../../../dominio/vacaciones/reglas-del-goce.js';
import type { GoceRegistradoDto, SolicitudDeGoce } from '../../dto/goce.dto.js';
import type { GocePreparado, PreparadorDeGoce } from '../../preparador-de-goce.js';
import type { ConsultasDeNovedades, RepositorioDeNovedades } from '../../puertos/puertos-de-novedades.js';
import { RECURSO_DE_NOVEDADES } from '../novedades/dependencias-de-novedades.js';
import { segunLaVista, type PeticionDeGoce } from './calcular-goce.js';

export interface DependenciasDeRegistrarGoce {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  novedades: Pick<RepositorioDeNovedades, 'agregarVarias' | 'bloquearPersonas'>;
  consultas: Pick<ConsultasDeNovedades, 'obtener'>;
  preparador: Pick<PreparadorDeGoce, 'preparar'>;
  /** Las formas de pago que se pueden registrar: la planilla de vacaciones (GOCE-1b) abre las demás. */
  pagosDisponibles: readonly PagoDeVacaciones[];
}

export class RegistrarGoce {
  constructor(private readonly dependencias: DependenciasDeRegistrarGoce) {}

  /**
   * Guarda el goce como una ausencia con motivo «vacaciones», con el candado de la persona, y lo deja en la auditoría.
   * @throws TrabajadorSinCondicionEnLaFecha, GoceTrasFiniquito, GoceInvalido, GocePendienteDePlanilla, GoceSeCruza, GoceSinSueldoPagado o
   *   GocePartido.
   */
  ejecutar(operador: Operador, { solicitud, vista }: PeticionDeGoce): Promise<GoceRegistradoDto> {
    const { unidadDeTrabajo, novedades, preparador } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await novedades.bloquearPersonas([solicitud.trabajadorId]);
      const preparado = await preparador.preparar(operador, solicitud);
      this.exigir(solicitud, preparado);
      const novedadId = await this.guardar(operador, { solicitud, preparado });
      return { ...segunLaVista(preparado, vista), novedadId };
    });
  }

  private exigir(solicitud: SolicitudDeGoce, preparado: GocePreparado): void {
    const { goce, tipoDePago, recibos, politica } = preparado;
    exigirGoceRegistrable({
      ...solicitud,
      disponibles: this.dependencias.pagosDisponibles,
      cruces: goce.cruces,
      tipoDePago,
      recibos,
      finiquitado: preparado.finiquitado,
      fechas: goce.dias.map(({ fecha }) => fecha),
      parte: goce.parte,
      gocePartido: politica.gocePartido,
    });
  }

  private async guardar(
    operador: Operador,
    { solicitud, preparado }: { solicitud: SolicitudDeGoce; preparado: GocePreparado },
  ): Promise<string> {
    const { novedades, consultas, auditoria } = this.dependencias;
    const { localidadId, grupoDePagoId } = preparado.condicion;
    const novedad = Novedad.deVacaciones(Identificador.desde(operador.empresaId), {
      trabajadorId: solicitud.trabajadorId,
      localidadId,
      grupoDePagoId,
      fecha: solicitud.primerDia,
      cantidad: String(preparado.goce.diasCalendario),
      diasHabiles: solicitud.diasHabiles,
      pagoDeVacaciones: solicitud.pago,
      observaciones: solicitud.observaciones,
    });
    await novedades.agregarVarias([novedad]);
    const registroId = novedad.id.valor;
    const registrada = await consultas.obtener(registroId);
    await auditoria.registrar({ recurso: RECURSO_DE_NOVEDADES, registroId, accion: 'crear', anterior: registrada });
    return registroId;
  }
}
