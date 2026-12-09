/** Las funciones de Ventas y cobros que la empresa tiene encendidas. */
export interface Funciones {
  caja: boolean;
  credito: boolean;
  cartera: boolean;
  controlDeExistencias: boolean;
}

export type NombreDeFuncion = keyof Funciones;

/** Otra persona con el permiso, que se identifica en el momento. */
export interface SegundaPersona {
  usuario: string;
  contrasena: string;
}

export interface CambioDeFunciones extends Funciones {
  motivo: string;
  /** Solo al apagar el control de existencias con mercadería: quetzales con hasta dos decimales. */
  conteo?: { valor: string };
  segundaPersona?: SegundaPersona;
}
