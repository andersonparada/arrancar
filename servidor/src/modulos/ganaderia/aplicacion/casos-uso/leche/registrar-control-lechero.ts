import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ControlRegistradoDto, SolicitudDeControl } from '../../dto/leche.dto.js';
import type { DependenciasDeControles } from './dependencias-de-leche.js';
import { RegistradorDeControl } from './registrador-de-control.js';

export class RegistrarControlLechero {
  private readonly registrador: RegistradorDeControl;

  constructor(private readonly dependencias: DependenciasDeControles) {
    this.registrador = new RegistradorDeControl(dependencias);
  }

  /**
   * Registra los litros de una hembra en un día. Con `claveDeCaptura`, repetir la misma solicitud devuelve el control
   * ya creado (`repetido`) y no duplica nada. Vender leche de una hembra en retiro exige `forzarRetiro` con motivo y el
   * permiso `ganaderia.retiros.forzar`; queda marcado y en la auditoría (`autorizar`).
   * @throws Lo mismo que `RegistradorDeControl.registrar`.
   */
  ejecutar(operador: Operador, solicitud: SolicitudDeControl): Promise<ControlRegistradoDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.registrador.registrar(operador, solicitud));
  }
}
