import { RecursoDuplicado } from '../../../core/compartido/aplicacion/errores.js';
import { DatoInvalido, ReglaDeNegocioInfringida } from '../../../core/compartido/dominio/errores.js';

/** Soporte abrió una versión que otra persona ya superó (o dos publicaron al mismo tiempo): HTTP 409. */
export class VersionDePlantillaDesactualizada extends RecursoDuplicado {
  override readonly codigo = 'version_de_plantilla_desactualizada';

  constructor() {
    super('La plantilla tiene una versión más nueva: ábrala otra vez para ver los cambios antes de publicar.');
  }
}

export class PlantillaDeChequeYaExiste extends RecursoDuplicado {
  override readonly codigo = 'plantilla_de_cheque_ya_existe';

  constructor() {
    super('Ya existe una plantilla de cheque con esa clave.', { campo: 'clave' });
  }
}

export class PlantillaDeChequeInactiva extends ReglaDeNegocioInfringida {
  readonly codigo = 'plantilla_de_cheque_inactiva';

  constructor() {
    super('La plantilla está inactiva: reactívela antes de publicar una versión.');
  }
}

export class PlantillaSinCambioDeEstado extends ReglaDeNegocioInfringida {
  readonly codigo = 'plantilla_de_cheque_sin_cambio_de_estado';

  constructor(activa: boolean) {
    super(activa ? 'La plantilla ya está activa.' : 'La plantilla ya está inactiva.');
  }
}

export class PlantillaSinVersionDeFabrica extends ReglaDeNegocioInfringida {
  readonly codigo = 'plantilla_sin_version_de_fabrica';

  constructor() {
    super('Solo las cuatro plantillas de fábrica tienen una versión de fábrica a la cual volver.');
  }
}

export class PlantillaNuevaIncompleta extends DatoInvalido {
  readonly codigo = 'plantilla_nueva_incompleta';

  constructor() {
    super('Escriba el formato completo o elija una plantilla para copiar, pero no las dos cosas.');
  }
}
