import { EventoDominio } from '../../../core/compartido/dominio/evento-dominio.js';
import type {
  SalidaDeValoresAnuladaEnEvento,
  SalidaDeValoresEnEvento,
} from '../../../core/contratos/cuentas-por-cobrar-dinero-guardado.contratos.js';
import type { SalidaDeValores } from './salida-de-valores.js';

export interface SalidaPorInformar {
  empresaId: string;
  salida: SalidaDeValores;
  conceptoNombre: string | null;
}

function datosDeLaSalida({ empresaId, salida, conceptoNombre }: SalidaPorInformar): SalidaDeValoresEnEvento {
  const { id, estado: _estado, entregadoA: _entregadoA, motivo: _motivo, ...resto } = salida;
  return { empresaId, salidaId: id, ...resto, conceptoNombre };
}

export class SalidaDeValoresRegistrada extends EventoDominio<SalidaDeValoresEnEvento> {
  readonly nombre = 'cuentas-por-cobrar.salida_de_valores_registrada';

  constructor(salida: SalidaPorInformar) {
    super(datosDeLaSalida(salida));
  }
}

export class SalidaDeValoresAnulada extends EventoDominio<SalidaDeValoresAnuladaEnEvento> {
  readonly nombre = 'cuentas-por-cobrar.salida_de_valores_anulada';

  constructor(salida: SalidaPorInformar, fechaDeAnulacion: string) {
    super({ ...datosDeLaSalida(salida), fechaDeAnulacion });
  }
}
