import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { PoliticasDeAnticipos } from '../aplicacion/puertos/puertos-de-descuentos.js';

/** Lee de la configuración (empresa, instalación o predeterminado) cómo se separan las funciones de los anticipos y en cuántas planillas se descuentan. */
export class PoliticasDeAnticiposEnConfiguracion implements PoliticasDeAnticipos {
  separacionDeFunciones({ cuentaId, empresaId }: Operador): Promise<'bloquear' | 'avisar'> {
    return configuracion.lector.obtener('planilla.anticipos.separacion_de_funciones', { cuentaId, empresaId });
  }

  anularAbonoDeDescuentoCubierto({ cuentaId, empresaId }: Operador): Promise<'reabrir' | 'rechazar'> {
    return configuracion.lector.obtener('planilla.anticipos.anular_abono_de_descuento_cubierto', {
      cuentaId,
      empresaId,
    });
  }

  periodosMinimos({ cuentaId, empresaId }: Operador): Promise<number> {
    return configuracion.lector.obtener('planilla.anticipos.periodos_minimos', { cuentaId, empresaId });
  }
}
