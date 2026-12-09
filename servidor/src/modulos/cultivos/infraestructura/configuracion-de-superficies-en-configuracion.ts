import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { ConfiguracionDeSuperficies } from '../aplicacion/puertos/siembras.js';
import type { FactoresDeSuperficie } from '../dominio/superficie.js';

/** Lee de la configuración por niveles las unidades de superficie que define Parcelas (su `dependeDe`). */
export class ConfiguracionDeSuperficiesEnConfiguracion implements ConfiguracionDeSuperficies {
  async factores(operador: Operador): Promise<FactoresDeSuperficie> {
    const [metrosPorVara, varasCuadradasPorManzana, varasCuadradasPorCaballeria] = await Promise.all([
      this.leer(operador, 'parcelas.unidades.metros_por_vara'),
      this.leer(operador, 'parcelas.unidades.varas_cuadradas_por_manzana'),
      this.leer(operador, 'parcelas.unidades.varas_cuadradas_por_caballeria'),
    ]);
    return { metrosPorVara, varasCuadradasPorManzana, varasCuadradasPorCaballeria };
  }

  varasPorLadoDeCuerda(operador: Operador): Promise<number> {
    return this.leer(operador, 'parcelas.unidades.varas_por_lado_de_cuerda');
  }

  private leer({ cuentaId, empresaId }: Operador, clave: string): Promise<number> {
    return configuracion.lector.obtener<number>(clave, { cuentaId, empresaId });
  }
}
