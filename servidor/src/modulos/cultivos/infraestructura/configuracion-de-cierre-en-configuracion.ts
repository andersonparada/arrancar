import { configuracion } from '../../core/configuracion/contexto.js';
import type { MetodoDelCierre } from '../aplicacion/dto/cierre.dto.js';
import type { ConfiguracionDeCierre } from '../aplicacion/puertos/cierres.js';

/** Lee de la configuración por niveles lo que la empresa fijó para el cierre de sus ciclos (`cultivos.cierre.*`). */
export class ConfiguracionDeCierreEnConfiguracion implements ConfiguracionDeCierre {
  async metodoVigente(operador: { cuentaId: string; empresaId: string }): Promise<Omit<MetodoDelCierre, 'origen'>> {
    const { cuentaId, empresaId } = operador;
    const leer = <T>(clave: string) => configuracion.lector.obtener<T>(clave, { cuentaId, empresaId });
    const coproductoAparte = await leer<MetodoDelCierre['coproductoAparte']>('cultivos.cosechas.coproducto_aparte');
    const subproductoAparte = await leer<MetodoDelCierre['subproductoAparte']>('cultivos.cosechas.subproducto_aparte');
    const sinProduccionEsperada = await leer<MetodoDelCierre['sinProduccionEsperada']>(
      'cultivos.cosechas.sin_produccion_esperada',
    );
    return { coproductoAparte, subproductoAparte, sinProduccionEsperada };
  }

  avisarSubproductoPendiente(operador: { cuentaId: string; empresaId: string }): Promise<boolean> {
    const { cuentaId, empresaId } = operador;
    return configuracion.lector.obtener<boolean>('cultivos.cierre.avisar_subproducto_pendiente', {
      cuentaId,
      empresaId,
    });
  }

  fechaSugerida(operador: { cuentaId: string; empresaId: string }): Promise<'ultimo_movimiento' | 'hoy'> {
    const { cuentaId, empresaId } = operador;
    return configuracion.lector.obtener<'ultimo_movimiento' | 'hoy'>('cultivos.cierre.fecha_sugerida', {
      cuentaId,
      empresaId,
    });
  }

  reabrirConParcelaOcupada(operador: {
    cuentaId: string;
    empresaId: string;
  }): Promise<'por_fechas_reales' | 'rechazar'> {
    const { cuentaId, empresaId } = operador;
    return configuracion.lector.obtener<'por_fechas_reales' | 'rechazar'>(
      'cultivos.cierre.reabrir_con_parcela_ocupada',
      {
        cuentaId,
        empresaId,
      },
    );
  }
}
