/** Estado de un paso: hecho, no hecho o `null` si no se pudo saber (nunca se explica por qué). */
export interface AvanceDeUnPaso {
  clave: string;
  hecho: boolean | null;
}

export interface AvanceDePuestaEnMarcha {
  pasos: AvanceDeUnPaso[];
}
