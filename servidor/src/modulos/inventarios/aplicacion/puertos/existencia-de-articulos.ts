export interface ArticuloYSuExistencia {
  id: string;
  codigo: string;
  nombre: string;
  llevaExistencia: boolean;
}

/** La marca «lleva existencia» de cada artículo. La seguridad por empresa (RLS) limita lo que se ve. */
export interface ExistenciaDeArticulos {
  obtener(articuloId: string): Promise<ArticuloYSuExistencia | null>;
  marcar(articuloId: string, llevaExistencia: boolean): Promise<void>;
}
