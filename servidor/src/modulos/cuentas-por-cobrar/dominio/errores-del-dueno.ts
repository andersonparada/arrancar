import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

export const AVISO_DEL_DUENO_CON_FECHA_ANTERIOR =
  'Regístrela con fecha de hoy y escriba en el motivo qué día entregó el dinero, o pida a otra persona que la autorice.';

export class DuenoSoloConFechaDeHoy extends ReglaDeNegocioInfringida {
  readonly codigo = 'dueno_solo_con_fecha_de_hoy';

  constructor() {
    super(AVISO_DEL_DUENO_CON_FECHA_ANTERIOR);
  }
}
