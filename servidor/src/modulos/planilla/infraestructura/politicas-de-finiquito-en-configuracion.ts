import type { ContextoEmpresa } from '../../core/compartido/aplicacion/contexto-empresa.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { PoliticaDeFiniquito, PoliticasDeFiniquito } from '../aplicacion/puertos/puertos-de-finiquito.js';
import type { PrestacionDeFiniquito } from '../dominio/calculo/finiquito/tipos.js';

/** Lee de la configuración (empresa, instalación o predeterminado) las reglas con que la planilla liquida (§23.4.6). */
export class PoliticasDeFiniquitoEnConfiguracion implements PoliticasDeFiniquito {
  async leer({ cuentaId, empresaId }: ContextoEmpresa): Promise<PoliticaDeFiniquito> {
    const destino = { cuentaId, empresaId };
    const leer = <T>(clave: string) => configuracion.lector.obtener<T>(`planilla.${clave}`, destino);
    const diasPorMes = await leer<30 | 'reales'>('calculo.dias_por_mes');
    return {
      habilitado: await leer<boolean>('finiquito.habilitado'),
      prestaciones: await leer<PrestacionDeFiniquito[]>('finiquito.prestaciones'),
      baseDeAguinaldoYBono14: await leer<PoliticaDeFiniquito['baseDeAguinaldoYBono14']>(
        'finiquito.base_de_aguinaldo_y_bono14',
      ),
      periodoAnterior: await leer<PoliticaDeFiniquito['periodoAnterior']>('finiquito.periodo_anterior'),
      divisorAnual: await leer<360 | 365>('finiquito.divisor_anual'),
      vacacionesConMinimoDeDias: await leer<boolean>('finiquito.vacaciones_con_minimo_de_dias'),
      diasPorMes: diasPorMes === 'reales' ? null : diasPorMes,
      empresaAgricola: await leer<PoliticaDeFiniquito['empresaAgricola']>('vacaciones.empresa_agricola_art_134'),
    };
  }
}
