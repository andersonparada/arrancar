import { auditarCambioDeEstado } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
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

  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  ejecutar(operador: Operador, { grupoDePagoId, solicitud }: CambioDeGrupoDePago): Promise<GrupoDePagoDto> {
    const { unidadDeTrabajo, repositorio, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const grupoDePago = await grupoDePagoExistente(repositorio, grupoDePagoId);
      const anterior = await consultas.obtener(grupoDePagoId);
      const antes = await this.dependencias.accesos.usuariosConAcceso(grupoDePagoId);
      grupoDePago.cambiarDatos(datosDeGrupoDePago(solicitud));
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
}
