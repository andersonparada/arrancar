/** Una opción para elegir en las ventanas de Ganadería: el registro y cómo se llama. */
export interface OpcionDeCatalogoDto {
  id: string;
  nombre: string;
}

/** Un artículo de Inventarios que se puede ligar a un producto sanitario. */
export interface ArticuloParaElegirDto extends OpcionDeCatalogoDto {
  codigo: string;
}

/** Lo que Ganadería ofrece para elegir sin pedir los permisos de Empresas, Terceros ni Inventarios. */
export interface CatalogosDeGanaderiaDto {
  fincas: OpcionDeCatalogoDto[];
  terceros: OpcionDeCatalogoDto[];
  articulos: ArticuloParaElegirDto[];
}
