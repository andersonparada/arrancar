import type {
  ConfiguracionDeParcelas,
  PedirArticuloEnContratos,
  UnidadDeLaEmpresa,
} from '../aplicacion/puertos/configuracion-y-avisos.js';

/** Configuración fija: los factores del INE, tres niveles y cuerdas de 25 varas. */
export class ConfiguracionDeParcelasFija implements ConfiguracionDeParcelas {
  constructor(private readonly niveles = 3) {}

  async factores() {
    return { metrosPorVara: 0.835905, varasCuadradasPorManzana: 10000, varasCuadradasPorCaballeria: 645816 };
  }

  async nivelesMaximos(): Promise<number> {
    return this.niveles;
  }

  async varasPorLadoDeCuerda(): Promise<number> {
    return 25;
  }

  async unidadParaMostrar(): Promise<UnidadDeLaEmpresa> {
    return 'manzana';
  }

  async umbralesDeInscripcion() {
    return { mesesParaInscribir: 36, mesesDeAnticipo: 12 };
  }

  pedirArticulo: PedirArticuloEnContratos = 'opcional';

  async pedirArticuloEnContratos() {
    return this.pedirArticulo;
  }
}
