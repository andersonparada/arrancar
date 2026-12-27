import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';
import { deCentavosEnteros } from './decimales.js';

/** La nota puede rebajar más de una cosa: hay que decir cuál. */
export class AplicacionDeLaNotaObligatoria extends DatoInvalido {
  readonly codigo = 'aplicacion_de_la_nota_obligatoria';

  constructor() {
    super('Elija qué cubre la nota: la mercadería recibida, la del saldo inicial o el flete.', { campo: 'sobre' });
  }
}

/** El monto de la nota se escribe solo al devolver mercadería del saldo inicial. */
export class MontoDeLaNotaInvalido extends DatoInvalido {
  readonly codigo = 'monto_de_la_nota_invalido';

  constructor(motivo: string) {
    super(motivo, { campo: 'montoDeLaNota' });
  }
}

export class NotaAplicadaAntesDeEmitirse extends ReglaDeNegocioInfringida {
  readonly codigo = 'nota_aplicada_antes_de_emitirse';

  constructor() {
    super('La fecha no puede ser anterior a la de la nota de crédito.');
  }
}

/** La rebaja del flete pasa de lo que se repartió de él menos lo ya rebajado. */
export class RebajaMayorQueLoRepartido extends ReglaDeNegocioInfringida {
  readonly codigo = 'rebaja_mayor_que_lo_repartido';

  constructor(netoCentavos: bigint) {
    super(`La rebaja pasa de lo repartido del flete que queda por rebajar (Q${deCentavosEnteros(netoCentavos)}).`, {
      netoCentavos: netoCentavos.toString(),
    });
  }
}

/** Un renglón de saldo inicial con devoluciones, rebajas o costos vigentes no se corrige ni se elimina. */
export class SaldoInicialConDocumentos extends ReglaDeNegocioInfringida {
  readonly codigo = 'saldo_inicial_con_documentos';

  constructor(numeros: readonly string[]) {
    super(`Este saldo inicial tiene documentos vigentes (${numeros.join(', ')}): anúlelos primero.`, {
      documentos: [...numeros],
    });
  }
}

/** La factura (o su resto) no vuelve a la bandeja mientras una nota suya esté aplicada al saldo inicial. */
export class NotaAplicadaAlSaldoInicial extends ReglaDeNegocioInfringida {
  readonly codigo = 'nota_aplicada_al_saldo_inicial';

  constructor(numeros: readonly string[]) {
    super(`Una nota de esta factura está aplicada al saldo inicial (${numeros.join(', ')}): anúlela primero.`, {
      documentos: [...numeros],
    });
  }
}

export class CostoAdicionalConRebajas extends ReglaDeNegocioInfringida {
  readonly codigo = 'costo_adicional_con_rebajas';

  constructor(numeros: readonly string[]) {
    super(`Tiene rebajas vigentes por nota de crédito (${numeros.join(', ')}): anúlelas primero.`, {
      documentos: [...numeros],
    });
  }
}

/** Un flete facturado antes del inicio ya venía en el costo del saldo inicial. */
export class FleteAnteriorAlInicio extends ReglaDeNegocioInfringida {
  readonly codigo = 'flete_anterior_al_inicio';

  constructor() {
    super('Esta factura es anterior al inicio de la empresa: el saldo inicial ya debía traer su costo. Descártela.');
  }
}
