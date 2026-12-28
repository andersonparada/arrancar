import type { MotivoDeSubida } from '../../dominio/fallo-de-subida.js';

/** Por dónde va una subida cortada: sirve para seguirla sin mandar otra vez lo que ya llegó. */
export interface AvanceDeSubida {
  id: string;
  tamanoDeParte: number;
  etiquetas: string[];
}

export interface EstadoDeLaNube {
  horasPermitidas: number;
  /** La fecha de la copia más nueva que se comprobó en el destino. */
  ultimaCopiaSubida: Date | null;
  error: { en: Date; motivo: MotivoDeSubida } | null;
}

export interface RegistroDeSubidas {
  estaSubida(ruta: string): Promise<boolean>;
  anotarSubida(ruta: string): Promise<void>;
  avanceDe(ruta: string): Promise<AvanceDeSubida | null>;
  /** Con `null` se olvida. */
  guardarAvance(ruta: string, avance: AvanceDeSubida | null): Promise<void>;
  leerEstado(): Promise<EstadoDeLaNube | null>;
  publicarEstado(estado: EstadoDeLaNube): Promise<void>;
}
