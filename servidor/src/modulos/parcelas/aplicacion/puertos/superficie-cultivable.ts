import type { NodoDeSuperficie } from '../../dominio/superficie-cultivable.js';

export interface LecturaDelArbolDeSuperficie {
  /** Las parcelas activas de la localidad (las que el operador ve) con su medición y su uso en la fecha. */
  enFecha(localidadId: string, fecha: string): Promise<NodoDeSuperficie[]>;
}
