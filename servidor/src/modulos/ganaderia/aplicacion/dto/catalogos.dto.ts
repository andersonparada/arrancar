import type { TipoDeInstalacion } from '../../dominio/instalacion.js';

/** Una opción para elegir en las ventanas de Ganadería: el registro y cómo se llama. */
export interface OpcionDeCatalogoDto {
  id: string;
  nombre: string;
}

/** Un artículo de Inventarios que se puede ligar a un producto sanitario. */
export interface ArticuloParaElegirDto extends OpcionDeCatalogoDto {
  codigo: string;
}

/** Un potrero (parcela de Parcelas) que se puede elegir como ubicación del animal; `localidadId` es su finca. */
export interface PotreroParaElegirDto extends OpcionDeCatalogoDto {
  localidadId: string;
  /** De pastoreo hoy (uso, animales o datos de potrero): se ofrece antes que las demás (MOD-VIS-2). */
  dePastoreo: boolean;
}

/** Una raza activa; `especie` permite ofrecer solo las de la especie del animal. */
export interface RazaParaElegirDto extends OpcionDeCatalogoDto {
  especie: string;
}

/** Un producto sanitario activo para aplicar: lo que hace falta para llenar la aplicación sin pedir el catálogo completo. */
export interface ProductoParaAplicarDto extends OpcionDeCatalogoDto {
  diasDeRetiroDeLeche: number;
  diasDeRetiroDeCarne: number;
  dosisSugerida: string | null;
  unidadDeDosis: string | null;
  /** El artículo de Inventarios ligado: sin él, la aplicación no puede descontar de una bodega. */
  articuloId: string | null;
}

/** Una instalación activa, con lo que cabe y lo que ya hay, para el formulario del lote. */
export interface InstalacionParaElegirDto extends OpcionDeCatalogoDto {
  localidadId: string;
  tipo: TipoDeInstalacion;
  capacidad: number | null;
  cabezas: number;
}

/** Lo que Ganadería ofrece para elegir sin pedir los permisos de Empresas, Terceros ni Inventarios. */
export interface CatalogosDeGanaderiaDto {
  fincas: OpcionDeCatalogoDto[];
  terceros: OpcionDeCatalogoDto[];
  articulos: ArticuloParaElegirDto[];
  /** Los potreros de las fincas que el operador ve. */
  parcelas: PotreroParaElegirDto[];
  razas: RazaParaElegirDto[];
  fierros: OpcionDeCatalogoDto[];
  /** Los productos activos, para quien registra aplicaciones sanitarias. */
  productosSanitarios: ProductoParaAplicarDto[];
  /** Las instalaciones activas de las fincas visibles, para quien registra o corrige lotes. */
  instalaciones: InstalacionParaElegirDto[];
}
