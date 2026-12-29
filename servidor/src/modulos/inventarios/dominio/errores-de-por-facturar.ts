import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

export class FaltaElPrecio extends ReglaDeNegocioInfringida {
  readonly codigo = 'falta_el_precio';

  constructor(mensaje: string) {
    super(mensaje);
  }
}

export class EntradaConPrecio extends ReglaDeNegocioInfringida {
  readonly codigo = 'entrada_con_precio';

  constructor() {
    super('Esa entrada ya tiene precio y ya entró a la bodega.');
  }
}

export class DevolucionMayorQueLoPorFacturar extends ReglaDeNegocioInfringida {
  readonly codigo = 'devolucion_mayor_que_lo_por_facturar';

  constructor(porFacturar: string) {
    super(`De esa entrada solo quedan ${porFacturar} por facturar.`);
  }
}

export class EntradaConDevoluciones extends ReglaDeNegocioInfringida {
  readonly codigo = 'entrada_con_devoluciones';

  constructor() {
    super('Tiene devoluciones vigentes: anúlelas primero.');
  }
}

export class FaltaElMotivoDeLaFoto extends ReglaDeNegocioInfringida {
  readonly codigo = 'falta_el_motivo_de_la_foto';

  constructor() {
    super('Escriba por qué reemplaza la foto.');
  }
}
