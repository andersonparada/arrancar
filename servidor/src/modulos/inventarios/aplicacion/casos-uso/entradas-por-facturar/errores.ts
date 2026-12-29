import { AccesoDenegado, RecursoDuplicado } from '../../../../core/compartido/aplicacion/errores.js';

export class ValeRepetido extends RecursoDuplicado {
  constructor() {
    super('Ya hay una entrada vigente con ese número de vale de este proveedor.');
  }
}

export class EntradaYaGuardadaConOtrosDatos extends RecursoDuplicado {
  constructor() {
    super('Esta entrada ya se guardó con otros datos. Revísela antes de anotarla de nuevo.');
  }
}

export class PreciosSinPermiso extends AccesoDenegado {
  constructor() {
    super('Su permiso no deja escribir precios: guarde sin precio.');
  }
}

export class CostosSinPermiso extends AccesoDenegado {
  constructor() {
    super('Ligar la factura o dar de baja muestra y cambia costos: pide también el permiso de ver costos.');
  }
}

export class FotoNoVisible extends AccesoDenegado {
  constructor() {
    super('Hay foto del vale, pero la ven quienes pueden ver costos y quien la subió.');
  }
}
