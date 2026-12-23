import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type {
  ConfiguracionDeParcelas,
  PedirArticuloEnContratos,
  UnidadDeLaEmpresa,
} from '../aplicacion/puertos/configuracion-y-avisos.js';
import type { UmbralesDeInscripcion } from '../dominio/aviso-de-inscripcion.js';
import type { FactoresDeSuperficie } from '../dominio/superficie.js';

/** Lee de la configuración por niveles (empresa, instalación) lo que Parcelas necesita. */
export class ConfiguracionDeParcelasEnConfiguracion implements ConfiguracionDeParcelas {
  async factores(operador: Operador): Promise<FactoresDeSuperficie> {
    const [metrosPorVara, varasCuadradasPorManzana, varasCuadradasPorCaballeria] = await Promise.all([
      this.leer<number>(operador, 'parcelas.unidades.metros_por_vara'),
      this.leer<number>(operador, 'parcelas.unidades.varas_cuadradas_por_manzana'),
      this.leer<number>(operador, 'parcelas.unidades.varas_cuadradas_por_caballeria'),
    ]);
    return { metrosPorVara, varasCuadradasPorManzana, varasCuadradasPorCaballeria };
  }

  nivelesMaximos(operador: Operador): Promise<number> {
    return this.leer<number>(operador, 'parcelas.jerarquia.niveles_maximos');
  }

  varasPorLadoDeCuerda(operador: Operador): Promise<number> {
    return this.leer<number>(operador, 'parcelas.unidades.varas_por_lado_de_cuerda');
  }

  unidadParaMostrar(operador: Operador): Promise<UnidadDeLaEmpresa> {
    return this.leer<UnidadDeLaEmpresa>(operador, 'parcelas.unidades.unidad_para_mostrar');
  }

  async umbralesDeInscripcion(operador: Operador): Promise<UmbralesDeInscripcion> {
    const [mesesParaInscribir, mesesDeAnticipo] = await Promise.all([
      this.leer<number>(operador, 'parcelas.contratos.meses_para_inscribir'),
      this.leer<number>(operador, 'parcelas.contratos.meses_de_anticipo_para_inscribir'),
    ]);
    return { mesesParaInscribir, mesesDeAnticipo };
  }

  pedirArticuloEnContratos(operador: Operador): Promise<PedirArticuloEnContratos> {
    return this.leer<PedirArticuloEnContratos>(operador, 'parcelas.contratos.pedir_articulo');
  }

  private leer<Valor>({ cuentaId, empresaId }: Operador, clave: string): Promise<Valor> {
    return configuracion.lector.obtener<Valor>(clave, { cuentaId, empresaId });
  }
}
