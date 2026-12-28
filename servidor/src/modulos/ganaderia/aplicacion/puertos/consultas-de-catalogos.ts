import type {
  ArticuloParaElegirDto,
  InstalacionParaElegirDto,
  OpcionDeCatalogoDto,
  PotreroParaElegirDto,
  ProductoParaAplicarDto,
  RazaParaElegirDto,
} from '../dto/catalogos.dto.js';

/** Lo que las ventanas de Ganadería ofrecen para elegir; corre dentro de la unidad de trabajo de quien la usa. */
export interface ConsultasDeCatalogosDeGanaderia {
  /** Las fincas que el operador ve (la seguridad por alcance oculta las demás). */
  fincas(): Promise<OpcionDeCatalogoDto[]>;
  /** Los terceros activos de la cuenta. */
  terceros(): Promise<OpcionDeCatalogoDto[]>;
  /** Los artículos activos de Inventarios de la empresa. */
  articulos(): Promise<ArticuloParaElegirDto[]>;
  /** Los potreros activos de las fincas que el operador ve; primero los de pastoreo en la fecha, sin quitar los demás. */
  parcelas(fecha: string): Promise<PotreroParaElegirDto[]>;
  /** Las razas activas de la empresa. */
  razas(): Promise<RazaParaElegirDto[]>;
  /** Los fierros activos de la empresa. */
  fierros(): Promise<OpcionDeCatalogoDto[]>;
  /** Los productos sanitarios activos de la empresa, con sus días de retiro. */
  productosSanitarios(): Promise<ProductoParaAplicarDto[]>;
  /** Las instalaciones activas de las fincas que el operador ve. */
  instalaciones(): Promise<InstalacionParaElegirDto[]>;
}
