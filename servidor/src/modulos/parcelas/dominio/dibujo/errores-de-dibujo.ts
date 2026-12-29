import { DatoInvalido, ReglaDeNegocioInfringida } from '../../../core/compartido/dominio/errores.js';

/** El dibujo no cumple sus reglas de forma. */
export class DibujoInvalido extends DatoInvalido {
  readonly codigo: string = 'dibujo_invalido';
}

export class DibujoFueraDeGuatemala extends DatoInvalido {
  readonly codigo = 'dibujo_fuera_de_guatemala';

  constructor() {
    super('Hay puntos fuera de Guatemala: revise que no estén invertidas la latitud y la longitud, o el sistema.');
  }
}

export class DibujoConLadosCruzados extends DatoInvalido {
  readonly codigo = 'dibujo_con_lados_cruzados';

  constructor(lado: number, otro: number) {
    super(`El lado ${lado} cruza al ${otro}: marque las esquinas en el orden en que se recorre el terreno.`, {
      lados: [lado, otro],
    });
  }
}

/** La misma clave de envío llegó con otro contenido. */
export class DibujoRepetidoConOtroContenido extends ReglaDeNegocioInfringida {
  readonly codigo = 'dibujo_repetido_con_otro_contenido';

  constructor() {
    super('Este envío ya se había guardado con otras esquinas: descarte el pendiente y vuelva a enviarlo.');
  }
}

export class DibujoYaAnulado extends ReglaDeNegocioInfringida {
  readonly codigo = 'dibujo_ya_anulado';

  constructor() {
    super('El dibujo ya está anulado.');
  }
}

export class DibujoUsadoEnMedicion extends ReglaDeNegocioInfringida {
  readonly codigo = 'dibujo_usado_en_medicion';

  constructor() {
    super('Una medición vigente usa este dibujo: anule primero esa medición.');
  }
}

export class DibujoConFechaFutura extends DatoInvalido {
  readonly codigo = 'dibujo_con_fecha_futura';

  constructor() {
    super('La fecha del dibujo no puede ser futura.');
  }
}

export class ParcelaConDemasiadosDibujos extends ReglaDeNegocioInfringida {
  readonly codigo = 'parcela_con_demasiados_dibujos';

  constructor(maximo: number) {
    super(`La parcela ya tiene ${maximo} dibujos, contando los anulados, y no admite más.`, { maximo });
  }
}

export class PlanoDemasiadoGrande extends ReglaDeNegocioInfringida {
  readonly codigo = 'plano_demasiado_grande';

  constructor(parcelas: number, maximo: number) {
    super(`El plano admite hasta ${maximo} parcelas activas en una finca y esta tiene ${parcelas}.`, {
      parcelas,
      maximo,
    });
  }
}
