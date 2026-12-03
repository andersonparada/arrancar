import { auditarCambioDeEstado } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { datosDeMedioDePago } from '../../datos-de-medio-de-pago.js';
import type { MedioDePagoDto, SolicitudDeMedioDePago } from '../../dto/medio-de-pago.dto.js';
import { medioDePagoExistente, type DependenciasDeMediosDePago } from './dependencias-de-medios-de-pago.js';

interface CambioDeMedioDePago {
  medioDePagoId: string;
  solicitud: SolicitudDeMedioDePago;
}

export class ActualizarMedioDePago {
  constructor(private readonly dependencias: DependenciasDeMediosDePago) {}

  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  ejecutar(operador: Operador, { medioDePagoId, solicitud }: CambioDeMedioDePago): Promise<MedioDePagoDto> {
    const { unidadDeTrabajo, repositorio, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const medioDePago = await medioDePagoExistente(repositorio, medioDePagoId);
      const anterior = await consultas.obtener(medioDePagoId);
      medioDePago.cambiarDatos(datosDeMedioDePago(solicitud));
      await repositorio.guardar(medioDePago);
      await auditarCambioDeEstado(this.dependencias.auditoria, {
        recurso: 'cuentas-por-cobrar.medios-de-pago',
        registroId: medioDePagoId,
        anterior,
        activoAntes: anterior.activo,
        activoDespues: solicitud.activo,
      });
      return consultas.obtener(medioDePagoId);
    });
  }
}
