import { auditarCambioDeEstado } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { AnclaDelGrupoEnUso, GrupoConCondicionesDeOtraLocalidad } from '../../../dominio/errores.js';
import { datosDeGrupoDePago } from '../../datos-de-grupo-de-pago.js';
import type { GrupoDePagoDto, SolicitudDeGrupoDePago } from '../../dto/grupo-de-pago.dto.js';
import { auditarAsignacionesAlGuardar } from './auditar-asignaciones-al-guardar.js';
import { grupoDePagoExistente, type DependenciasDeGruposDePago } from './dependencias-de-grupos-de-pago.js';

interface CambioDeGrupoDePago {
  grupoDePagoId: string;
  solicitud: SolicitudDeGrupoDePago;
}

export class ActualizarGrupoDePago {
  constructor(private readonly dependencias: DependenciasDeGruposDePago) {}

  /**
   * @throws RecursoNoEncontrado si no existe o no es de la empresa.
   * @throws GrupoConCondicionesDeOtraLocalidad si fija una localidad y hay condiciones de otra (§5.10).
   * @throws AnclaDelGrupoEnUso si mueve el día de descanso o la fecha ancla de un grupo con planillas o vacaciones.
   */
  ejecutar(operador: Operador, { grupoDePagoId, solicitud }: CambioDeGrupoDePago): Promise<GrupoDePagoDto> {
    const { unidadDeTrabajo, repositorio, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const grupoDePago = await grupoDePagoExistente(repositorio, grupoDePagoId);
      const anterior = await consultas.obtener(grupoDePagoId);
      const antes = await this.dependencias.accesos.usuariosConAcceso(grupoDePagoId);
      const { localidadId } = solicitud;
      if (localidadId && (await consultas.hayCondicionesDeOtraLocalidad(grupoDePagoId, localidadId))) {
        throw new GrupoConCondicionesDeOtraLocalidad();
      }
      grupoDePago.cambiarDatos(await this.datosQueSePuedenGuardar(solicitud, anterior));
      await repositorio.guardar(grupoDePago);
      await auditarAsignacionesAlGuardar(this.dependencias, { operador, grupoDePago, antes });
      await auditarCambioDeEstado(this.dependencias.auditoria, {
        recurso: 'planilla.grupos-de-pago',
        registroId: grupoDePagoId,
        anterior,
        activoAntes: anterior.activo,
        activoDespues: solicitud.activo,
      });
      return consultas.obtener(grupoDePagoId);
    });
  }

  /** Con la semana ya usada, la fecha ancla no se mueve. */
  private async datosQueSePuedenGuardar(solicitud: SolicitudDeGrupoDePago, anterior: GrupoDePagoDto) {
    const datos = datosDeGrupoDePago(solicitud, anterior);
    const seMueve = datos.fechaAncla !== anterior.fechaAncla;
    if (seMueve && (await this.dependencias.consultas.semanaYaUsada(anterior.id))) throw new AnclaDelGrupoEnUso();
    return datos;
  }
}
