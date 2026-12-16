import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { LectorDePoliticaDeContingencia } from '../aplicacion/puertos/puertos-de-reportes.js';
import type { PoliticaDeContingencia } from '../aplicacion/reportes/contingencia/hechos-de-contingencia.js';
import type { AjustesDeNaturaleza } from '../dominio/contingencia-laboral.js';

/** Lee de la configuración (empresa, instalación o el predeterminado) lo que cambia la contingencia laboral. */
export class PoliticaDeContingenciaEnConfiguracion implements LectorDePoliticaDeContingencia {
  async leer({ cuentaId, empresaId }: Operador): Promise<PoliticaDeContingencia> {
    const destino = { cuentaId, empresaId };
    const leer = <T>(clave: string) => configuracion.lector.obtener<T>(clave, destino);
    return {
      diasParaPagarElFiniquito: await leer<number>('planilla.finiquito.dias_para_pagar'),
      diasSinActividad: await leer<number>('planilla.relaciones.dias_sin_actividad'),
      diasSinDpiPorAnio: await leer<number>('planilla.sin_dpi.dias_por_anio'),
      diasParaAvisoDeRetiro: await leer<number>('planilla.retiros.dias_para_aviso'),
      finiquitoHabilitado: await leer<boolean>('planilla.finiquito.habilitado'),
      cuotasOmitidas: await leer<'revelar' | 'provisionar'>('planilla.contingencia.cuotas_omitidas'),
      naturalezas: await leer<AjustesDeNaturaleza>('planilla.contingencia.naturaleza_de_avisos'),
    };
  }
}
