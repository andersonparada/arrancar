import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Un dato de un ajuste no cumple sus reglas. */
export class AjusteInvalido extends DatoInvalido {
  readonly codigo = 'ajuste_invalido';
}

/** El ajuste ya se aprobó, se rechazó o se anuló: solo uno por aprobar admite esa acción. */
export class AjusteNoPorAprobar extends ReglaDeNegocioInfringida {
  readonly codigo = 'ajuste_no_por_aprobar';

  constructor() {
    super('El ajuste ya no está por aprobar.');
  }
}

/** Solo un ajuste aprobado tiene un documento que anular. */
export class AjusteNoAprobado extends ReglaDeNegocioInfringida {
  readonly codigo = 'ajuste_no_aprobado';

  constructor() {
    super('Solo se anula un ajuste aprobado: uno por aprobar se rechaza.');
  }
}

/** Segregación de funciones: quien registró el ajuste no lo aprueba (salvo que la empresa lo permita). */
export class AprobarLoPropio extends ReglaDeNegocioInfringida {
  readonly codigo = 'aprobar_lo_propio';

  constructor() {
    super('Otra persona debe aprobar este ajuste: quien lo registró no puede aprobarlo.');
  }
}

/** Quien aprueba la pérdida que anotó escribe por qué. */
export class MotivoParaAprobarLoPropio extends ReglaDeNegocioInfringida {
  readonly codigo = 'motivo_para_aprobar_lo_propio';

  constructor() {
    super('Usted anotó esta pérdida: para aprobarla escriba el motivo, que queda en la auditoría.');
  }
}

/** Segregación de funciones: quien registró un ajuste que otra persona aprobó no lo anula (salvo que la empresa lo permita). */
export class AnularLoPropio extends ReglaDeNegocioInfringida {
  readonly codigo = 'anular_lo_propio';

  constructor(deUnaVentaAnulada: boolean) {
    const hecho = deUnaVentaAnulada ? 'Usted anuló esa venta' : 'Usted registró este ajuste';
    const pedido = deUnaVentaAnulada ? 'anular este ajuste' : 'anularlo';
    super(
      `${hecho}: otra persona con permiso para anular ajustes debe ${pedido}. Si trabaja solo, pida a soporte que lo habilite.`,
    );
  }
}

/** Un `error_de_registro` se refiere a una salida que no existe, no está vigente o no es del mismo artículo y lote. */
export class ErrorDeRegistroSinSalida extends ReglaDeNegocioInfringida {
  readonly codigo = 'error_de_registro_sin_salida';

  constructor() {
    super('Un error de registro corrige una salida vigente del mismo artículo y lote: elija la salida que corrige.');
  }
}

/** Una salida que ordenó otro módulo no se corrige con un ajuste: se anula desde ese módulo (A-14). */
export class ErrorDeRegistroDeOtroModulo extends ReglaDeNegocioInfringida {
  readonly codigo = 'error_de_registro_de_otro_modulo';

  constructor() {
    super('Una salida que ordenó otro módulo no se corrige así: anúlela desde ese módulo.');
  }
}

/** Se pidió corregir más de lo que salió en esa salida (menos lo ya corregido). */
export class ErrorDeRegistroMayorQueLaSalida extends ReglaDeNegocioInfringida {
  readonly codigo = 'error_de_registro_mayor_que_la_salida';

  constructor(disponible: string) {
    super(`La salida solo admite corregir ${disponible} más: ya se corrigió el resto.`, { disponible });
  }
}

/** La salida corregida está en un mes abierto: se anula y se registra bien. */
export class ErrorDeRegistroEnMesAbierto extends ReglaDeNegocioInfringida {
  readonly codigo = 'error_de_registro_en_mes_abierto';

  constructor() {
    super(
      'Esa salida está en un mes abierto: anúlela y regístrela de nuevo bien. El error de registro es para meses cerrados.',
    );
  }
}

/** Una salida a obra o uso propio ya está en el costo de un activo: se anula la salida o se corrige en Activos fijos (INV-A16). */
export class ErrorDeRegistroDeObra extends ReglaDeNegocioInfringida {
  readonly codigo = 'error_de_registro_de_obra';

  constructor() {
    super(
      'Una salida a obra o uso propio no se corrige así: anule la salida si su mes está abierto, o corríjala en Activos fijos.',
    );
  }
}

/** No se anula un documento que otro ajuste ya corrigió: primero se anula la corrección. */
export class DocumentoConCorrecciones extends ReglaDeNegocioInfringida {
  readonly codigo = 'documento_con_correcciones';

  constructor() {
    super('Un ajuste de error de registro corrige este documento: anule primero ese ajuste.');
  }
}

export class FechaDeSoporteNoValida extends DatoInvalido {
  readonly codigo = 'fecha_de_soporte_no_valida';
}
