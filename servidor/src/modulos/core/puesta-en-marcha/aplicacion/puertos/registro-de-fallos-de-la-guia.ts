/** Un paso de la guía que falló. Quien registra decide qué se escribe: nunca el mensaje del error. */
export interface FalloDeUnPaso {
  paso: string;
  empresaId: string;
  /** El error tal como se lanzó; el mensaje de un error de la base trae la consulta y sus parámetros. */
  error: unknown;
}

export interface RegistroDeFallosDeLaGuia {
  fallo(datos: FalloDeUnPaso): void;
}
