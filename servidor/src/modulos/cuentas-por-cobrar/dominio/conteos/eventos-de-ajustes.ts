import { EventoDominio } from '../../../core/compartido/dominio/evento-dominio.js';
import type {
  AjusteDeConteoAnuladoEnEvento,
  AjusteDeConteoEnEvento,
} from '../../../core/contratos/cuentas-por-cobrar-dinero-guardado.contratos.js';
import type { AjusteDeConteo } from './ajuste-de-conteo.js';

function datosDelAjuste(empresaId: string, ajuste: AjusteDeConteo): AjusteDeConteoEnEvento {
  const { id, conteoId, fecha, tipo, montoCentavos, destinoDelFaltante } = ajuste;
  return { empresaId, ajusteId: id, conteoId, fecha, tipo, montoCentavos, destinoDelFaltante };
}

export class AjusteDeConteoRegistrado extends EventoDominio<AjusteDeConteoEnEvento> {
  readonly nombre = 'cuentas-por-cobrar.ajuste_de_conteo_registrado';

  constructor(empresaId: string, ajuste: AjusteDeConteo) {
    super(datosDelAjuste(empresaId, ajuste));
  }
}

export class AjusteDeConteoAnulado extends EventoDominio<AjusteDeConteoAnuladoEnEvento> {
  readonly nombre = 'cuentas-por-cobrar.ajuste_de_conteo_anulado';

  constructor(empresaId: string, ajuste: AjusteDeConteo, fechaDeAnulacion: string) {
    super({ ...datosDelAjuste(empresaId, ajuste), fechaDeAnulacion });
  }
}
