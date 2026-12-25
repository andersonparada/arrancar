import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Un dato de la marca «ya está contado» no cumple sus reglas. */
export class CompraYaContadaInvalida extends DatoInvalido {
  readonly codigo = 'compra_ya_contada_invalida';
}

export class CicloSinSaldoInicialDondeContar extends ReglaDeNegocioInfringida {
  readonly codigo = 'ciclo_sin_saldo_inicial_donde_contar';

  constructor() {
    super('Este ciclo no empezó con saldo inicial: anote primero lo «Ya gastado».');
  }
}

export class CompraYaContadaYaDeshecha extends ReglaDeNegocioInfringida {
  readonly codigo = 'compra_ya_contada_ya_deshecha';

  constructor() {
    super('Esta marca ya está deshecha.');
  }
}

/** La compra se emitió pasado el plazo para decir que ya estaba contada (`meses_para_ya_contado`). */
export class YaContadoFueraDePlazo extends ReglaDeNegocioInfringida {
  readonly codigo = 'ya_contado_fuera_de_plazo';

  constructor(meses: number) {
    const plazo = meses === 1 ? '1 mes' : `${meses} meses`;
    super(
      meses === 0
        ? 'Esta compra no es de antes del inicio: hable con su contador.'
        : `Ya pasaron más de ${plazo} desde el inicio: hable con su contador.`,
    );
  }
}

/** La empresa eligió no dejar marcar más de lo que se anotó en el saldo inicial. */
export class YaContadoMayorQueElSaldo extends ReglaDeNegocioInfringida {
  readonly codigo = 'ya_contado_mayor_que_el_saldo';

  constructor(detalles: { saldo: string; marcado: string }) {
    super(
      `Con esto marcaría más de lo que anotó en «Ya gastado» (${detalles.saldo}). Corrija primero «Ya gastado» o ` +
        'revise el monto.',
      detalles,
    );
  }
}

/** Marcar más que el saldo se avisa y pide confirmación. */
export class YaContadoSinConfirmar extends ReglaDeNegocioInfringida {
  readonly codigo = 'ya_contado_sin_confirmar';

  constructor(mensaje: string) {
    super(mensaje);
  }
}

/** Bajar o quitar el saldo inicial dejaría menos de lo que ya está marcado. */
export class SaldoInicialConComprasYaContadas extends ReglaDeNegocioInfringida {
  readonly codigo = 'saldo_inicial_con_compras_ya_contadas';

  constructor(marcadoCentavos: number) {
    super(
      `Hay compras marcadas como ya contadas en este saldo inicial por Q${deCentavos(marcadoCentavos)}. Deshaga ` +
        'primero esas marcas.',
    );
  }
}
