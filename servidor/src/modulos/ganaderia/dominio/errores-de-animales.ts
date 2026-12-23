import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** El potrero es de otra finca distinta de la del animal. */
export class ParcelaDeOtraLocalidad extends ReglaDeNegocioInfringida {
  readonly codigo = 'parcela_de_otra_localidad';
}

/** El potrero está inactivo y no recibe animales. */
export class ParcelaInactiva extends ReglaDeNegocioInfringida {
  readonly codigo = 'parcela_inactiva';
}

/** Un animal con historia (cambios, categorías, crías…) se da de baja, no se borra. */
export class AnimalConHistoria extends ReglaDeNegocioInfringida {
  readonly codigo = 'animal_con_historia';
}

/** La fecha de un cambio no es posterior a la del cambio anterior: los períodos no se traslapan. */
export class FechaAnteriorALaVigente extends DatoInvalido {
  readonly codigo = 'fecha_anterior_a_la_vigente';
}

/** El cambio pedido deja todo como estaba. */
export class CambioSinEfecto extends DatoInvalido {
  readonly codigo = 'cambio_sin_efecto';
}

/** No se dijo la categoría y el dominio no puede proponerla (falta la fecha de nacimiento). */
export class CategoriaObligatoria extends DatoInvalido {
  readonly codigo = 'categoria_obligatoria';
}

/** Algo que la fila del Excel nombra (raza, madre, padre) no aparece entre lo que el operador ve; `campo` es su columna. */
export class ReferenciaDeFilaNoEncontrada extends DatoInvalido {
  readonly codigo = 'referencia_no_encontrada';

  constructor(mensaje: string, campo: string) {
    super(mensaje, { campo });
  }
}

/** La empresa pide el potrero en cada alta y traslado, y no se dio. */
export class PotreroObligatorio extends DatoInvalido {
  readonly codigo = 'potrero_obligatorio';

  constructor(mensaje: string, campo: string) {
    super(mensaje, { campo });
  }
}

/** Un fierro del animal es del catálogo o es ajeno (texto), no los dos ni ninguno. */
export class FierroDelAnimalInvalido extends DatoInvalido {
  readonly codigo = 'fierro_del_animal_invalido';
}
