import { auditarCambioDeEstado } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { datosDeMedioDePago } from '../../datos-de-medio-de-pago.js';
import type { MedioDePagoDto, SolicitudDeMedioDePago } from '../../dto/medio-de-pago.dto.js';
import {
  medioDePagoExistente,
  type DependenciasDeMediosDePago,
} from '../../apoyo/medios-de-pago/dependencias-de-medios-de-pago.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

interface CambioDeMedioDePago {
  medioDePagoId: string;
  solicitud: SolicitudDeMedioDePago;
}

export class ActualizarMedioDePago extends CasoDeUsoConFuncion<CambioDeMedioDePago, MedioDePagoDto> {
  readonly requisito = exento(
    'Catálogo de configuración: se mantiene aunque la función esté apagada, porque se prepara antes de encenderla',
  );

  constructor(private readonly dependencias: DependenciasDeMediosDePago) {
    super(dependencias.guardia);
  }

  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  protected async correr(
    operador: Operador,
    { medioDePagoId, solicitud }: CambioDeMedioDePago,
  ): Promise<MedioDePagoDto> {
    const { repositorio, consultas } = this.dependencias;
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
  }
}
