/** Una parte de la siembra donde se hizo la labor; lo interpreta Cultivos, aquí solo se reenvía. */
export interface LugarDeLabor {
  tipo: 'parcela' | 'zona';
  id: string;
  areaM2: string | null;
  cantidad: string | null;
}

/** La siembra y la parte de ella; sin `lugares`, toda la siembra. */
export interface LugarDeTarjeta {
  cicloId: string;
  lugares: LugarDeLabor[];
}

/** Como viaja: en el borrador, `cicloId` nulo dice que todavía falta decir dónde. */
export interface LugarDelEnvio {
  cicloId: string | null;
  lugares?: LugarDeLabor[];
}

export interface SiembraParaLabores {
  cicloId: string;
  codigo: string;
  nombre: string;
  cultivo: string;
  /** Cómo se lee la labor hecha en toda la siembra. */
  texto: string;
  /** Solo si ya está cerrada: admite el trabajo de antes de esa fecha. */
  cerradaEl?: string;
  parcelas: { id: string; codigo: string; nombre: string; texto: string }[];
}
