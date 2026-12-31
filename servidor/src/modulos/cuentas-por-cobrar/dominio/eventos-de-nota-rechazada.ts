import { EventoDominio } from '../../core/compartido/dominio/evento-dominio.js';
import '../../core/contratos/cuentas-por-cobrar-notas-rechazadas.contratos.js';
import type { RebajaVueltaACobrar } from '../../core/contratos/cuentas-por-cobrar-notas-rechazadas.contratos.js';

export class RebajaRechazadaVueltaACobrar extends EventoDominio<RebajaVueltaACobrar> {
  readonly nombre = 'cuentas-por-cobrar.rebaja_rechazada_vuelta_a_cobrar';
  constructor(datos: RebajaVueltaACobrar) {
    super(datos);
  }
}
