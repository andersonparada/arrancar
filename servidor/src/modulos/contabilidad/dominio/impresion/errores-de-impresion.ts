import { DatoInvalido, ReglaDeNegocioInfringida } from '../../../core/compartido/dominio/errores.js';

/** La impresión pasa del rango de folios habilitado (P-7 = a): se registra la nueva habilitación primero. */
export class FoliosHabilitadosInsuficientes extends ReglaDeNegocioInfringida {
  readonly codigo = 'folios_habilitados_insuficientes';

  constructor(datos: { hojas: number; restantes: number }) {
    super(
      `La impresión necesita ${datos.hojas} folios y la habilitación registrada solo tiene ${datos.restantes}: registre la nueva habilitación.`,
      datos,
    );
  }
}

/** La puente de apertura tiene saldo: un balance firmado así no es veraz (arts. 374 y 379; P-4 = sí). */
export class PuenteDeAperturaSinCuadrar extends ReglaDeNegocioInfringida {
  readonly codigo = 'puente_de_apertura_sin_cuadrar';

  constructor(saldo: string) {
    super(
      `La puente de apertura tiene un saldo de ${saldo}: no se imprime este libro en definitivo hasta regularizarlo. La copia sí se imprime.`,
      { saldo },
    );
  }
}

/**
 * Con la apertura sin armar, el mes impreso quedaría definitivo y la apertura ya no se podría armar (CT-ORI-i). El
 * cierre del ejercicio, cuando se programe, lleva la misma regla.
 */
export class AperturaSinArmar extends ReglaDeNegocioInfringida {
  readonly codigo = 'apertura_sin_armar';

  constructor() {
    super(
      'La apertura de la contabilidad no está armada y, si imprime en definitivo, ya no se podrá armar. Si la carga ' +
        'inicial sigue abierta, ciérrela; si ya está cerrada, arme la apertura en «Inicio de la contabilidad». Si el ' +
        'mes en que empieza la contabilidad está cerrado, reábralo antes. La copia sí se imprime.',
    );
  }
}

/** Los meses de una impresión definitiva deben estar cerrados. */
export class PeriodoSinCerrarParaImprimir extends ReglaDeNegocioInfringida {
  readonly codigo = 'periodo_sin_cerrar_para_imprimir';

  constructor(periodo: string) {
    super(`Cierre primero el período ${periodo}: solo se imprime en definitivo lo cerrado.`, { periodo });
  }
}

/** Alguno de los meses ya se imprimió en definitivo en este libro: se anula esa impresión antes de repetirla. */
export class MesesYaImpresos extends ReglaDeNegocioInfringida {
  readonly codigo = 'meses_ya_impresos';

  constructor(impresionId: string) {
    super('Esos meses ya se imprimieron en definitivo en este libro: anule esa impresión si las hojas se dañaron.', {
      impresionId,
    });
  }
}

/** La solicitud no cabe en el libro: rango de meses, modo o ejercicio sin contabilidad. */
export class SolicitudDeImpresionInvalida extends DatoInvalido {
  readonly codigo = 'impresion_invalida';
}

/** La habilitación de folios no cumple sus reglas. */
export class HabilitacionInvalida extends DatoInvalido {
  readonly codigo = 'habilitacion_invalida';
}

/** El último folio no puede quedar por debajo del mayor que ya se imprimió. */
export class FolioMenorQueLoImpreso extends ReglaDeNegocioInfringida {
  readonly codigo = 'folio_menor_que_lo_impreso';

  constructor(impreso: number) {
    super(`Ya se imprimieron folios hasta el ${impreso}: el último folio no puede ser menor.`, {
      campo: 'ultimoFolio',
      impreso,
    });
  }
}

/** La impresión ya estaba anulada: sus folios no se reusan ni se anulan dos veces. */
export class ImpresionYaAnulada extends ReglaDeNegocioInfringida {
  readonly codigo = 'impresion_ya_anulada';

  constructor() {
    super('Esta impresión ya está anulada.');
  }
}

/** La solicitud salta meses que aún no se imprimen: el libro habilitado sigue el orden cronológico. */
export class SolicitudConHuecoEnElLibro extends ReglaDeNegocioInfringida {
  readonly codigo = 'impresion_con_hueco';

  constructor(pendiente: string) {
    super(`Imprima primero en definitivo desde el período ${pendiente}: el libro se imprime en orden cronológico.`, {
      pendiente,
    });
  }
}

/** El Libro de Estados Financieros que llega a diciembre incluye el cierre del año. */
export class EstadosDelAnioHastaElCierre extends ReglaDeNegocioInfringida {
  readonly codigo = 'estados_del_anio_hasta_el_cierre';

  constructor() {
    super(
      'Los Estados Financieros que llegan a diciembre se piden hasta el período 13 (cierre del ejercicio), con el ' +
        'año ya cerrado. El período 13 no se pide solo.',
    );
  }
}

/** El Mayor y los Estados Financieros arrastran los saldos del año anterior: se cierra primero. */
export class EjercicioAnteriorSinCerrarParaImprimir extends ReglaDeNegocioInfringida {
  readonly codigo = 'ejercicio_anterior_sin_cerrar_para_imprimir';

  constructor(anterior: number) {
    super(
      `Cierre primero el año ${anterior}: este libro arrastra sus saldos y no se imprime en definitivo sin cerrarlo.`,
      { anterior },
    );
  }
}

/** El Diario sí se puede imprimir antes de cerrar el año anterior, pero solo si quien imprime lo confirma. */
export class ConfirmeElDiarioAntesDelCierre extends ReglaDeNegocioInfringida {
  readonly codigo = 'confirme_diario_antes_del_cierre';

  constructor(anterior: number) {
    super(
      `El cierre de ${anterior} quedará en folios posteriores. Lo correcto es cerrar ${anterior} y luego imprimir enero.`,
      { anterior },
    );
  }
}

/**
 * La misma confirmación cuando el año anterior ya cerró pero su período 13 no se ha impreso en el libro: el cierre
 * quedaría igual en folios posteriores a los de enero.
 */
export class ConfirmeImprimirEneroAntesDelCierre extends ReglaDeNegocioInfringida {
  readonly codigo = 'confirme_diario_antes_del_cierre';

  constructor(anterior: number) {
    super(
      `El período 13 (cierre) de ${anterior} aún no se ha impreso en este libro y quedará en folios posteriores. Lo ` +
        `correcto es imprimir primero el período 13 de ${anterior} y luego enero.`,
      { anterior },
    );
  }
}
