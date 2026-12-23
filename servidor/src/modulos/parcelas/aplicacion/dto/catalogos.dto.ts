/** Una opción para elegir en las ventanas de Parcelas: el registro y cómo se llama. */
export interface OpcionDeCatalogoDto {
  id: string;
  nombre: string;
}

/** Un tipo de parcela para elegir; los inactivos viajan marcados para que la pantalla conserve el que una parcela ya tiene. */
export interface TipoParaElegirDto extends OpcionDeCatalogoDto {
  activo: boolean;
}

/** Lo que Parcelas ofrece para elegir sin pedir los permisos de Empresas. */
export interface CatalogosDeParcelasDto {
  localidades: OpcionDeCatalogoDto[];
  inmuebles: OpcionDeCatalogoDto[];
  tipos: TipoParaElegirDto[];
}

/** Lo que se elige al registrar un contrato de tenencia: la localidad y la contraparte (un tercero de la cuenta). */
export interface CatalogosDeContratosDto {
  localidades: OpcionDeCatalogoDto[];
  contrapartes: OpcionDeCatalogoDto[];
  parcelas: ParcelaParaElegirDto[];
  articulos: ArticuloParaElegirDto[];
  unidades: UnidadParaElegirDto[];
}

/** Un artículo de Inventarios para la renta en especie: su unidad base es la que se propone. */
export interface ArticuloParaElegirDto {
  id: string;
  codigo: string;
  nombre: string;
  unidadBaseId: string;
}

export interface UnidadParaElegirDto {
  id: string;
  nombre: string;
  simbolo: string;
}

/** Una parcela activa para marcarla en un contrato, sin pedir el permiso de ver parcelas. */
export interface ParcelaParaElegirDto {
  id: string;
  localidadId: string;
  /** El terreno del que es división; nulo si no lo es. */
  parcelaMadreId: string | null;
  codigo: string;
  nombre: string;
}
