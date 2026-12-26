/** Lo que la ventana de una labor necesita para preguntar «¿En qué se trabaja?». */
export interface EnlacesDeLaboresDto {
  /** Con Cultivos activo y los jornales de las siembras saliendo de Planilla. */
  preguntar: boolean;
  libres: { tipoDeLaborId: string; nombre: string }[];
  enlazadas: { tipoDeLaborId: string; nombre: string; laborId: string }[];
}
