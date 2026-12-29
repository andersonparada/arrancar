import { ReglaDeNegocioInfringida } from '../../../core/compartido/dominio/errores.js';

/** Ya salió, o puede haber salido: hay que esperar a saber qué pasó. */
export class SolicitudEnCurso extends ReglaDeNegocioInfringida {
  readonly codigo = 'solicitud_en_curso';

  constructor(mensaje = 'La factura ya se está certificando: espere a saber qué pasó.') {
    super(mensaje);
  }
}

export class SolicitudNoCancelable extends ReglaDeNegocioInfringida {
  readonly codigo = 'solicitud_no_cancelable';

  constructor() {
    super('Esa factura ya terminó su trámite con el certificador: ya no se puede cancelar.');
  }
}

export class SolicitudYaResuelta extends ReglaDeNegocioInfringida {
  readonly codigo = 'solicitud_ya_resuelta';

  constructor(mensaje = 'Esa factura ya no está como para hacer eso: actualice la lista.') {
    super(mensaje);
  }
}

export class ConexionDetenida extends ReglaDeNegocioInfringida {
  readonly codigo = 'conexion_detenida';

  constructor() {
    super('La conexión está detenida: reanúdela en Mi certificador.');
  }
}

export class NitQueNoCoincide extends ReglaDeNegocioInfringida {
  readonly codigo = 'conexion_no_disponible';

  constructor() {
    super('El NIT de la empresa no es el de la conexión con el certificador.');
  }
}
