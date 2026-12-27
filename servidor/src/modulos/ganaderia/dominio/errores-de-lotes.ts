import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Un dato del lote no cumple sus reglas (código, metas o fechas). */
export class LoteInvalido extends DatoInvalido {
  readonly codigo = 'lote_invalido';
}

/** Lo que ya ocurrió en el lote y limita sus fechas. */
export type HistoriaDelLote = {
  /** La entrada más antigua de un animal al lote. */
  primeraEntrada: string | null;
  /** El día en que salió el último animal (el siguiente a la última pertenencia). */
  ultimaSalida: string | null;
  /** El primer traslado vigente del lote entero a otra finca. */
  primerTraslado: string | null;
  /** Si el lote ya tuvo cabezas alguna vez, aunque hoy no las tenga. */
  conHistoria?: boolean;
};

/** Un lote tiene una sola especie: no recibe animales de otra. */
export class EspecieDistintaDelLote extends DatoInvalido {
  readonly codigo = 'especie_distinta_del_lote';
}

/** El animal es de una finca distinta de la del lote; para pasarlo de finca se traslada. */
export class AnimalDeOtraFincaQueElLote extends ReglaDeNegocioInfringida {
  readonly codigo = 'animal_de_otra_finca_que_el_lote';
}

/** El lote está cerrado: no recibe animales ni se edita hasta reabrirlo. */
export class LoteCerrado extends ReglaDeNegocioInfringida {
  readonly codigo = 'lote_cerrado';
}

/** Cerrar o eliminar un lote exige que no queden animales vigentes en él. */
export class LoteConAnimales extends ReglaDeNegocioInfringida {
  readonly codigo = 'lote_con_animales';
}

/** El animal ya salió del hato: no entra a lotes ni se traslada. */
export class AnimalDadoDeBaja extends ReglaDeNegocioInfringida {
  readonly codigo = 'animal_dado_de_baja';
}
