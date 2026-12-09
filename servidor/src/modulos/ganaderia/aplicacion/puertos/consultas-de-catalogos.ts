import type { ArticuloParaElegirDto, OpcionDeCatalogoDto } from '../dto/catalogos.dto.js';

/** Lo que las ventanas de Ganadería ofrecen para elegir; corre dentro de la unidad de trabajo de quien la usa. */
export interface ConsultasDeCatalogosDeGanaderia {
  /** Las fincas que el operador ve (la seguridad por alcance oculta las demás). */
  fincas(): Promise<OpcionDeCatalogoDto[]>;
  /** Los terceros activos de la cuenta. */
  terceros(): Promise<OpcionDeCatalogoDto[]>;
  /** Los artículos activos de Inventarios de la empresa. */
  articulos(): Promise<ArticuloParaElegirDto[]>;
}
