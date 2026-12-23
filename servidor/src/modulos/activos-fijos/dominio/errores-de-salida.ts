import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Una compra anterior al inicio de la empresa se descarta diciendo por qué. */
export class CausaDeDescarteRequerida extends DatoInvalido {
  readonly codigo = 'causa_de_descarte_requerida';

  constructor() {
    super('Diga si el bien ya está en los saldos iniciales o si es un gasto.');
  }
}

export class CausaDeDescarteNoAplica extends DatoInvalido {
  readonly codigo = 'causa_de_descarte_no_aplica';

  constructor() {
    super('La causa solo se indica en una compra anterior al inicio de la empresa.');
  }
}

export class ConceptoDeGastoRequerido extends DatoInvalido {
  readonly codigo = 'concepto_de_gasto_requerido';

  constructor() {
    super('Elija a qué concepto de gasto va.');
  }
}

export class ConceptoDeGastoNoValido extends DatoInvalido {
  readonly codigo = 'concepto_de_gasto_no_valido';

  constructor(sinConceptos: boolean) {
    super(
      sinConceptos
        ? 'No hay conceptos de gasto disponibles. Cree uno en Conceptos de gasto o pídalo a quien administra el Libro de compras.'
        : 'Ese concepto de gasto no se puede usar aquí: elija uno activo que no sea de activo fijo ni de inventario.',
    );
  }
}

export class ConceptoDeGastoNoAplica extends DatoInvalido {
  readonly codigo = 'concepto_de_gasto_no_aplica';

  constructor() {
    super('El concepto de gasto solo se indica al llevar el costo a un bien de control.');
  }
}

/** La salida ya tiene su concepto (para cambiarlo, deshaga y repita) o no necesita nada. */
export class SalidaSinNadaQueCompletar extends ReglaDeNegocioInfringida {
  readonly codigo = 'sin_nada_que_completar';

  constructor() {
    super('No hay nada que completar. Para cambiar un concepto ya puesto, deshaga y vuelva a registrar.');
  }
}

/** Una mejora o rebaja con notas de crédito no se fecha antes que ellas (C-7). */
export class FechaAnteriorALaNota extends ReglaDeNegocioInfringida {
  readonly codigo = 'fecha_anterior_a_la_nota';

  constructor(fechaDeLaNota: string) {
    const [anio, mes, dia] = fechaDeLaNota.split('-');
    super(`La fecha no puede ser anterior a la de la nota de crédito (${dia}/${mes}/${anio}).`);
  }
}

interface NotaPendiente {
  /** Serie y número de la nota. */
  documento: string;
  fecha: string;
  /** Rige el inicio de la empresa y no su emisión. */
  porElInicio: boolean;
  /** La operación trae además líneas que sí se pueden capitalizar. */
  hayOtrasLineas: boolean;
}

/** Una nota de crédito sin marca no se aplica a un activo antes de su fecha de efecto (C-8). */
export class NotaAntesDeSuFecha extends ReglaDeNegocioInfringida {
  readonly codigo = 'nota_antes_de_su_fecha';

  constructor({ documento, fecha, porElInicio, hayOtrasLineas }: NotaPendiente) {
    const [anio, mes, dia] = fecha.split('-');
    const inicio = porElInicio ? ', el inicio de la empresa' : '';
    super(
      `La nota de crédito ${documento} cuenta desde el ${dia}/${mes}/${anio}${inicio}. Aplíquela al activo a partir ` +
        'de ese día; mientras tanto queda en «Por capitalizar».' +
        (hayOtrasLineas ? ' Lo demás puede capitalizarlo ahora.' : ''),
    );
  }
}
