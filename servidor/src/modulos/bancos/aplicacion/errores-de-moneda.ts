import { RecursoEnUso } from '../../core/compartido/aplicacion/errores.js';

/** La cuenta ya tiene movimientos (aunque estén anulados): su moneda no se cambia, la base tampoco lo permite (§7.2 punto 1). */
export class MonedaDeCuentaConMovimientos extends RecursoEnUso {
  override readonly codigo = 'moneda_de_cuenta_con_movimientos';

  constructor() {
    super('La cuenta ya tiene movimientos, aunque estén anulados, y no se puede cambiar su moneda.');
  }
}

/** Una solicitud pendiente guarda su monto en la moneda de la cuenta y su equivalente en quetzales: cambiarla las desfasaría. */
export class MonedaDeCuentaConSolicitudesPendientes extends RecursoEnUso {
  override readonly codigo = 'moneda_de_cuenta_con_solicitudes_pendientes';

  constructor() {
    super('La cuenta tiene solicitudes de aprobación pendientes: resuélvalas o cancélelas antes de cambiar su moneda.');
  }
}
