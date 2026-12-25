import type { ContextoEmpresa } from '../../core/compartido/aplicacion/contexto-empresa.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { EleccionDeReserva } from '../aplicacion/aviso-de-reserva-de-indemnizacion.js';

/** La elección está hecha si el valor sale de algún nivel guardado y no del de fábrica. */
export class EleccionDeReservaEnConfiguracion implements EleccionDeReserva {
  async hecha({ cuentaId, empresaId }: ContextoEmpresa): Promise<boolean> {
    const origen = await configuracion.lector.origenDe('planilla.provisiones.indemnizacion', { cuentaId, empresaId });
    return origen !== 'predeterminado';
  }
}
