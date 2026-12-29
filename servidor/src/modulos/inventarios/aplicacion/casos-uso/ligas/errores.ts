import { RecursoDuplicado } from '../../../../core/compartido/aplicacion/errores.js';

export class LigaYaGuardadaConOtrosDatos extends RecursoDuplicado {
  constructor() {
    super('Esta factura ya se ligó con otros datos. Revísela antes de ligarla de nuevo.');
  }
}

export class BajaYaGuardadaConOtrosDatos extends RecursoDuplicado {
  constructor() {
    super('Esta baja ya se guardó con otros datos. Revísela antes de darla de nuevo.');
  }
}
