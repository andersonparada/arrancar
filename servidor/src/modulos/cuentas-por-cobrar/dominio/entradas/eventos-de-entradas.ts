import { EventoDominio } from '../../../core/compartido/dominio/evento-dominio.js';
import type {
  EntradaDeValoresAnuladaEnEvento,
  EntradaDeValoresEnEvento,
} from '../../../core/contratos/cuentas-por-cobrar-dinero-guardado.contratos.js';

export class EntradaDeValoresRegistrada extends EventoDominio<EntradaDeValoresEnEvento> {
  readonly nombre = 'cuentas-por-cobrar.entrada_de_valores_registrada';

  constructor(datos: EntradaDeValoresEnEvento) {
    super(datos);
  }
}

export class EntradaDeValoresAnulada extends EventoDominio<EntradaDeValoresAnuladaEnEvento> {
  readonly nombre = 'cuentas-por-cobrar.entrada_de_valores_anulada';

  constructor(datos: EntradaDeValoresAnuladaEnEvento) {
    super(datos);
  }
}
