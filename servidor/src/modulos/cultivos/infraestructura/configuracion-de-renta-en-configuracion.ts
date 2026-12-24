import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { ConfiguracionDeRenta } from '../aplicacion/puertos/renta-en-especie.js';
import type { PoliticaDeRenta } from '../dominio/politica-de-renta.js';

/** Lee de la configuración por niveles las variables de la renta en especie (`cultivos.renta_en_especie.*`). */
export class ConfiguracionDeRentaEnConfiguracion implements ConfiguracionDeRenta {
  async politica({ cuentaId, empresaId }: Operador): Promise<PoliticaDeRenta> {
    const destino = { cuentaId, empresaId };
    const leer = <T>(nombre: string) => configuracion.lector.obtener<T>(`cultivos.renta_en_especie.${nombre}`, destino);
    const [fechaContable, topePorCosecha, porcentaje, ajusteAlCerrar, fueraDeLaVidaDelCiclo, articuloDistinto, dias] =
      await Promise.all([
        leer<PoliticaDeRenta['fechaContable']>('fecha_contable'),
        leer<PoliticaDeRenta['topePorCosecha']>('tope_por_cosecha'),
        leer<PoliticaDeRenta['porcentaje']>('porcentaje'),
        leer<PoliticaDeRenta['ajusteAlCerrar']>('ajuste_al_cerrar'),
        leer<PoliticaDeRenta['fueraDeLaVidaDelCiclo']>('fuera_de_la_vida_del_ciclo'),
        leer<PoliticaDeRenta['articuloDistinto']>('articulo_distinto'),
        leer<number>('dias_para_devengo_antiguo'),
      ]);
    return {
      ...{ fechaContable, topePorCosecha, porcentaje, ajusteAlCerrar, fueraDeLaVidaDelCiclo, articuloDistinto },
      diasParaDevengoAntiguo: dias,
      baseDeLaCosecha: await leer<PoliticaDeRenta['baseDeLaCosecha']>('base_de_la_cosecha'),
    };
  }
}
