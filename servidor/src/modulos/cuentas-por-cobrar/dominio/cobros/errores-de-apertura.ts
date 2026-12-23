import { ReglaDeNegocioInfringida } from '../../../core/compartido/dominio/errores.js';

export class SoloSaldosIniciales extends ReglaDeNegocioInfringida {
  readonly codigo = 'solo_saldos_iniciales';

  constructor(etiqueta: string) {
    super(`El documento ${etiqueta} no es un saldo inicial: no se cobra con la cuenta de apertura.`);
  }
}

export class CorrijaElSaldoInicial extends ReglaDeNegocioInfringida {
  readonly codigo = 'corrija_el_saldo_inicial';

  constructor(etiqueta: string) {
    super(
      `El saldo inicial ${etiqueta} no tiene ningún movimiento: con la carga abierta, corríjalo en Saldos iniciales.`,
    );
  }
}
