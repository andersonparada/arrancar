import { configuracion } from '../../core/configuracion/contexto.js';
import type { ConfiguracionDeJornales, ParametrosDeJornalesDeLaEmpresa } from '../aplicacion/puertos/labores.js';

type Destino = { cuentaId: string; empresaId: string };

/** Lo configurado en quetzales (o porcentaje) con a lo más dos decimales, como entero de centavos (o centésimas). */
const aCentesimas = (valor: number | null): number | null => (valor === null ? null : Math.round(valor * 100));

/** Lee de la configuración por niveles lo que la empresa fijó para sus jornales (`cultivos.jornales.*`). */
export class ConfiguracionDeJornalesEnConfiguracion implements ConfiguracionDeJornales {
  async obtener(destino: Destino): Promise<ParametrosDeJornalesDeLaEmpresa> {
    const tarifa = await this.leer<number | null>('cultivos.jornales.tarifa_diaria', destino);
    const bonificacion = await this.leer<number | null>('cultivos.jornales.bonificacion_diaria', destino);
    const prestaciones = await this.leer<number>('cultivos.jornales.factor_de_prestaciones', destino);
    const cuotas = await this.leer<number>('cultivos.jornales.factor_de_cuotas_patronales', destino);
    const minimo = await this.leer<number | null>('cultivos.jornales.salario_minimo_agricola_diario', destino);
    return {
      tarifaCentavos: aCentesimas(tarifa),
      bonificacionCentavos: aCentesimas(bonificacion),
      factorDePrestaciones: aCentesimas(prestaciones) ?? 0,
      factorDeCuotasPatronales: aCentesimas(cuotas) ?? 0,
      salarioMinimoCentavos: aCentesimas(minimo),
    };
  }

  private leer<T>(clave: string, { cuentaId, empresaId }: Destino): Promise<T> {
    return configuracion.lector.obtener<T>(clave, { cuentaId, empresaId });
  }
}
