import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Un dato del servicio no cumple sus reglas (tipo, toro o responsable). */
export class ServicioInvalido extends DatoInvalido {
  readonly codigo = 'servicio_invalido';
}

/** Un dato del diagnóstico de preñez no cumple sus reglas (método, resultado o días de gestación). */
export class DiagnosticoInvalido extends DatoInvalido {
  readonly codigo = 'diagnostico_invalido';
}

/** Un dato del parto no cumple sus reglas (tipo, cantidad de crías o sus datos). */
export class PartoInvalido extends DatoInvalido {
  readonly codigo = 'parto_invalido';
}

/** Las crías del parto pasan del máximo de su especie (`diseno-ganaderia.md` §22.4). */
export class CriasPorPartoFueraDeRango extends DatoInvalido {
  readonly codigo = 'crias_por_parto_fuera_de_rango';
}

/** El servicio, el diagnóstico, el parto y el secado son de hembras. */
export class EventoSoloParaHembras extends ReglaDeNegocioInfringida {
  readonly codigo = 'evento_solo_para_hembras';
}

/** La especie no lleva su reproducción en el sistema (aves, mulas). */
export class EspecieSinReproduccion extends ReglaDeNegocioInfringida {
  readonly codigo = 'especie_sin_reproduccion';
}

/** El servicio que se liga al diagnóstico o al parto es de otra hembra o es posterior. */
export class ServicioNoCorresponde extends DatoInvalido {
  readonly codigo = 'servicio_no_corresponde';
}

/** La hembra no tiene una lactancia abierta que secar. */
export class LactanciaNoAbierta extends ReglaDeNegocioInfringida {
  readonly codigo = 'lactancia_no_abierta';
}

/** El secado cae antes del inicio de la lactancia. */
export class SecadoInvalido extends DatoInvalido {
  readonly codigo = 'secado_invalido';
}

/** Alguna cría del parto no se ve (otra finca): no se puede anular el parto sin revisarla. */
export class CriasDelPartoNoVisibles extends ReglaDeNegocioInfringida {
  readonly codigo = 'crias_del_parto_no_visibles';
}

/** Las crías del parto ya tienen historia (eventos, traslados, otra categoría): no se puede anular el parto. */
export class PartoConCriasConHistoria extends ReglaDeNegocioInfringida {
  readonly codigo = 'parto_con_crias_con_historia';
}

/** El destete no corresponde a la categoría o a la especie del animal. */
export class DesteteNoCorresponde extends ReglaDeNegocioInfringida {
  readonly codigo = 'destete_no_corresponde';
}

/** Ya hay un servicio a pocos días: hay que confirmar que es otro celo. */
export class MismoCelo extends ReglaDeNegocioInfringida {
  readonly codigo = 'mismo_celo';
}

/** La especie pare camada: el parto se anota como camada, no cría por cría. */
export class EspecieConCamada extends ReglaDeNegocioInfringida {
  readonly codigo = 'especie_con_camada';
}

/** La camada ya tiene su destete: no se desteta otra vez ni se anula el parto sin anular antes el destete. */
export class CamadaDestetada extends ReglaDeNegocioInfringida {
  readonly codigo = 'camada_destetada';
}

/** Un dato de la camada (lote, peso, especie de la madre) no cumple sus reglas. */
export class CamadaInvalida extends DatoInvalido {
  readonly codigo = 'camada_invalida';
}
