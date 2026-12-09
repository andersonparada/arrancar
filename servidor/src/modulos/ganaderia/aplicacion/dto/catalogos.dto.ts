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
}

/** Una raza activa; `especie` permite ofrecer solo las de la especie del animal. */
export interface RazaParaElegirDto extends OpcionDeCatalogoDto {
  especie: string;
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
}
