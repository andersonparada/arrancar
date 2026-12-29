import '../../../core/contratos/cuentas-por-cobrar-compensaciones.contratos.js';
import { EventoDominio } from '../../../core/compartido/dominio/evento-dominio.js';
import type { EventosDominio } from '../../../core/eventos/bus-eventos.js';

type Registrada = EventosDominio['cuentas-por-cobrar.compensacion_registrada'];
type Anulada = EventosDominio['cuentas-por-cobrar.compensacion_anulada'];

export class CompensacionRegistrada extends EventoDominio<Registrada> {
  readonly nombre = 'cuentas-por-cobrar.compensacion_registrada';

  constructor(datos: Registrada) {
    super(datos);
  }
}

export class CompensacionAnulada extends EventoDominio<Anulada> {
  readonly nombre = 'cuentas-por-cobrar.compensacion_anulada';

  constructor(datos: Anulada) {
    super(datos);
  }
}
