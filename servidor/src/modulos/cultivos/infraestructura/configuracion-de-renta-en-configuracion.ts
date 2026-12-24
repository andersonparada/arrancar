import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { ConfiguracionDeRenta } from '../aplicacion/puertos/renta-en-especie.js';
import type { PoliticaDeRenta } from '../dominio/politica-de-renta.js';

/** Lee de la configuración por niveles las variables de la renta en especie (`cultivos.renta_en_especie.*`). */
export class ConfiguracionDeRentaEnConfiguracion implements ConfiguracionDeRenta {
  async politica({ cuentaId, empresaId }: Operador): Promise<PoliticaDeRenta> {
    const destino = { cuentaId, empresaId };
    const leer = <T>(nombre: string) => configuracion.lector.obtener<T>(`cultivos.renta_en_especie.${nombre}`, destino);
    const fechaContable = await leer<PoliticaDeRenta['fechaContable']>('fecha_contable');
    const topePorCosecha = await leer<PoliticaDeRenta['topePorCosecha']>('tope_por_cosecha');
    const porcentaje = await leer<PoliticaDeRenta['porcentaje']>('porcentaje');
    const ajusteAlCerrar = await leer<PoliticaDeRenta['ajusteAlCerrar']>('ajuste_al_cerrar');
    const fueraDeLaVidaDelCiclo = await leer<PoliticaDeRenta['fueraDeLaVidaDelCiclo']>('fuera_de_la_vida_del_ciclo');
    const articuloDistinto = await leer<PoliticaDeRenta['articuloDistinto']>('articulo_distinto');
    const dias = await leer<number>('dias_para_devengo_antiguo');
    return {
      ...{ fechaContable, topePorCosecha, porcentaje, ajusteAlCerrar, fueraDeLaVidaDelCiclo, articuloDistinto },
      diasParaDevengoAntiguo: dias,
      baseDeLaCosecha: await leer<PoliticaDeRenta['baseDeLaCosecha']>('base_de_la_cosecha'),
    };
  }
}
