import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Un dato del traslado no cumple sus reglas (guía, transportista, placa, cabezas o destino). */
export class TrasladoInvalido extends DatoInvalido {
  readonly codigo = 'traslado_invalido';
}

/** El motivo de una anulación es demasiado corto o demasiado largo. */
export class MotivoMuyCorto extends DatoInvalido {
  readonly codigo = 'motivo_muy_corto';
}

/** Un traslado sale de una sola finca: los animales elegidos están en varias. */
export class AnimalesDeVariasFincas extends DatoInvalido {
  readonly codigo = 'animales_de_varias_fincas';
}

/** No hay animales que trasladar (el lote está vacío o la lista llegó vacía). */
export class TrasladoSinAnimales extends DatoInvalido {
  readonly codigo = 'traslado_sin_animales';
}

/** Solo se anula el último traslado de cada animal: después hubo otro movimiento. */
export class TrasladoNoEsElUltimo extends ReglaDeNegocioInfringida {
  readonly codigo = 'traslado_no_es_el_ultimo';
}

/** Quien traslada o anula necesita alcance sobre las dos fincas; con una sola no puede escribir. */
export class LocalidadFueraDeAlcance extends ReglaDeNegocioInfringida {
  readonly codigo = 'localidad_fuera_de_alcance';
}
