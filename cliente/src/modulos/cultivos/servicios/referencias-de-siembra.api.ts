/** Una localidad para elegir; Cultivos las ofrece sin pedir los permisos de Parcelas ni de Empresas. */
export interface LocalidadParaElegir {
  id: string;
  nombre: string;
}

/** Lo que Cultivos necesita de una parcela para sembrarla. */
export interface ParcelaParaSembrar {
  id: string;
  codigo: string;
  nombre: string;
  localidadId: string;
  superficieUtilM2: string | null;
  activo: boolean;
}
