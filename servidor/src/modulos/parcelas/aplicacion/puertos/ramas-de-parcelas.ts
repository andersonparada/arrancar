/** Una parcela de un árbol con la superficie útil que regía en la fecha, en m² con dos decimales. */
export interface NodoDeRamaDeParcelas {
  parcelaId: string;
  madreId: string | null;
  codigo: string;
  nombre: string;
  activa: boolean;
  superficieUtilM2: string | null;
}

export interface LecturaDeRamas {
  /** Todas las parcelas (activas o no) de los árboles donde están las pedidas; solo las que el operador ve. */
  de(parcelaIds: readonly string[], fecha: string): Promise<NodoDeRamaDeParcelas[]>;
}
