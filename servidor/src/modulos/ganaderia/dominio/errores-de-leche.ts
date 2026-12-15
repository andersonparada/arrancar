import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Un dato del ordeño, de una entrega o del control lechero no cumple sus reglas (litros, turno, textos). */
export class LecheInvalida extends DatoInvalido {
  readonly codigo = 'leche_invalida';
}

/** Los destinos del ordeño (entregada, terneros, consumo, descarte y merma) no suman los litros totales. */
export class DestinosDeLecheNoCuadran extends DatoInvalido {
  readonly codigo = 'destinos_de_leche_no_cuadran';
}

/** Las entregas por comprador no suman los litros entregados del ordeño. */
export class EntregasNoCuadran extends DatoInvalido {
  readonly codigo = 'entregas_no_cuadran';
}

/** La especie no tiene lactancia que se ordeñe: no lleva ordeño ni control lechero. */
export class EspecieNoOrdena extends DatoInvalido {
  readonly codigo = 'especie_no_ordena';
}

/** La hembra tiene retiro de leche vigente: su leche no se vende (se descarta) salvo con el permiso de forzar. */
export class LecheEnRetiro extends ReglaDeNegocioInfringida {
  readonly codigo = 'leche_en_retiro';
}

/** El control lechero por hembra está apagado en la configuración de la empresa. */
export class ControlLecheroApagado extends ReglaDeNegocioInfringida {
  readonly codigo = 'control_lechero_apagado';
}
