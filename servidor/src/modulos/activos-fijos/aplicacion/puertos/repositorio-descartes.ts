import type { CausaDeDescarte } from '../../dominio/descarte.js';

/** Cómo se clasifica la salida de una línea descartada (CT-ORI-g). */
export interface ClasificacionDeDescarte {
  /** Solo en una compra anterior al inicio de la empresa; nula vale como gasto. */
  causa: CausaDeDescarte | null;
  conceptoDeGastoId: string | null;
}

/** El descarte de una línea: se apartó de la bandeja porque era gasto o ya estaba en los saldos iniciales. */
export interface DescarteDeLinea extends ClasificacionDeDescarte {
  id: string;
  lineaId: string;
  documentoId: string;
  motivo: string;
  /** El instante en que se descartó. */
  descartadaEn: Date;
  /** `false` en los anteriores a CT-ORI-g: su salida aún no llegó a Contabilidad. */
  eventoPublicado: boolean;
  /** `false` si la línea se devolvió a la bandeja. */
  vigente: boolean;
}

/** Lo que se guarda al descartar una línea. */
export type NuevoDescarte = Omit<DescarteDeLinea, 'descartadaEn' | 'eventoPublicado' | 'vigente'> & {
  empresaId: string;
};

/** Guarda los descartes de la bandeja (la bandeja misma no tiene tabla: es una consulta sobre el libro). */
export interface RepositorioDescartes {
  vigente(lineaId: string): Promise<DescarteDeLinea | null>;
  porId(descarteId: string): Promise<DescarteDeLinea | null>;
  agregar(descarte: NuevoDescarte): Promise<void>;
  /** Marca el descarte como devuelto a la bandeja, con quien lo devolvió y cuándo. */
  devolver(descarteId: string, usuarioId: string, ahora: Date): Promise<void>;
  /** Completa la causa o el concepto y deja el descarte como publicado. */
  completar(descarteId: string, clasificacion: ClasificacionDeDescarte): Promise<void>;
}
