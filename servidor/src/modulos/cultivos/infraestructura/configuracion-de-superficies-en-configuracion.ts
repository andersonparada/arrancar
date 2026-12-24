import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { ConfiguracionDeSuperficies } from '../aplicacion/puertos/siembras.js';
import type { FactoresDeSuperficie, UnidadDeSuperficie } from '../dominio/superficie.js';

/** Lee de la configuración por niveles las unidades de superficie que define Parcelas (su `dependeDe`). */
export class ConfiguracionDeSuperficiesEnConfiguracion implements ConfiguracionDeSuperficies {
  async factores(operador: Operador): Promise<FactoresDeSuperficie> {
    const metrosPorVara = await this.leer(operador, 'parcelas.unidades.metros_por_vara');
    const varasCuadradasPorManzana = await this.leer(operador, 'parcelas.unidades.varas_cuadradas_por_manzana');
    const varasCuadradasPorCaballeria = await this.leer(operador, 'parcelas.unidades.varas_cuadradas_por_caballeria');
    return { metrosPorVara, varasCuadradasPorManzana, varasCuadradasPorCaballeria };
  }

  varasPorLadoDeCuerda(operador: Operador): Promise<number> {
    return this.leer(operador, 'parcelas.unidades.varas_por_lado_de_cuerda');
  }

  unidadParaMostrar(operador: Operador): Promise<UnidadDeSuperficie> {
    return this.leer<UnidadDeSuperficie>(operador, 'parcelas.unidades.unidad_para_mostrar');
  }

  private leer<T = number>({ cuentaId, empresaId }: Operador, clave: string): Promise<T> {
    return configuracion.lector.obtener<T>(clave, { cuentaId, empresaId });
  }
}
