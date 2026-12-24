import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { PoliticasDeRetenciones } from '../aplicacion/puertos/puertos-de-retenciones.js';

export class RetencionesEnConfiguracion implements PoliticasDeRetenciones {
  async frenaSiempreLosAlimentos({ cuentaId, empresaId }: Operador): Promise<boolean> {
    const clave = 'planilla.embargos.freno_por_alimentos_posteriores';
    return (await configuracion.lector.obtener<string>(clave, { cuentaId, empresaId })) === 'siempre';
  }
}
