import { EventoDominio } from '../../core/compartido/dominio/evento-dominio.js';
import type { EventosDominio } from '../../core/eventos/bus-eventos.js';
import '../../core/contratos/parcelas.contratos.js';

export type DatosDeUsoCambiado = EventosDominio['parcelas.uso_cambiado'];

/** Se abrió, cerró o eliminó un período de uso de una parcela (lo escucharán Contabilidad y los módulos de rubro). */
export class UsoCambiado extends EventoDominio<DatosDeUsoCambiado> {
  readonly nombre = 'parcelas.uso_cambiado';

  constructor(datos: DatosDeUsoCambiado) {
    super(datos);
  }
}
