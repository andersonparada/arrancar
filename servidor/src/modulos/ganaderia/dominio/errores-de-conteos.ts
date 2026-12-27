import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Un dato del conteo o de sus líneas no cumple sus reglas (responsable, cabezas, categoría, potrero repetido…). */
export class ConteoInvalido extends DatoInvalido {
  readonly codigo = 'conteo_invalido';
}

/** El conteo ya no se puede cambiar: está cerrado o anulado (un conteo cerrado solo se anula). */
export class ConteoCerrado extends ReglaDeNegocioInfringida {
  readonly codigo = 'conteo_cerrado';
}

/** La acción pide un conteo cerrado (con la foto del sistema fijada) y todavía está abierto. */
export class ConteoSinCerrar extends ReglaDeNegocioInfringida {
  readonly codigo = 'conteo_sin_cerrar';
}

/** El animal no es un faltante de este conteo: estaba contado, no estaba en la finca ese día o el conteo no fue por arete. */
export class FaltanteNoCorresponde extends ReglaDeNegocioInfringida {
  readonly codigo = 'faltante_no_corresponde';
}

/** En ese lote no sobran (o ya se anotaron) tantas cabezas como las que se quieren dar de alta. */
export class SobranteNoCorresponde extends ReglaDeNegocioInfringida {
  readonly codigo = 'sobrante_no_corresponde';
}

/** La jornada tiene conteos: un conteo no se elimina, se anula, y con él la jornada se queda. */
export class JornadaConConteos extends ReglaDeNegocioInfringida {
  readonly codigo = 'jornada_con_conteos';
}
