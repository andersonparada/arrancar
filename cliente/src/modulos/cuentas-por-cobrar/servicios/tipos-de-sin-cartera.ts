/** Lo que el cliente debe (cargo) o lo que tiene a favor, todavía fuera de la cartera. */
export type ClaseSinCartera = 'por_cobrar_sin_cartera' | 'saldo_a_favor_sin_cartera';

/** Un renglón de la bandeja «Por cobrar sin cartera»; el dinero viaja como texto. */
export interface PendienteSinCartera {
  documentoId: string;
  clase: ClaseSinCartera;
  tipo: string;
  serie: string | null;
  numero: string;
  clienteId: string | null;
  clienteNombre: string | null;
  fechaEmision: string;
  total: string;
  saldo: string;
  /** Por qué no puede entrar a la cartera; `null` si puede. */
  impedimento: string | null;
}

export interface GrupoPorAclarar {
  cantidad: number;
  monto: string;
}

/** Lo que no sale en la bandeja porque el libro no dice cómo se cobró. */
export interface SinAclarar {
  facturas: GrupoPorAclarar;
  notasDeDebito: GrupoPorAclarar;
  notasDeCredito: GrupoPorAclarar;
  notasDeAbono: GrupoPorAclarar;
  consumidorFinal: GrupoPorAclarar;
  notasAConsumidorFinal: GrupoPorAclarar;
  contadoConRetencion: GrupoPorAclarar;
  contadoAnulados: GrupoPorAclarar;
}

export interface ResultadoDeIngresar {
  ingresados: number;
  /** Clientes que quedaron sobre su límite de crédito; no bloquean. */
  avisos: string[];
}

export interface SeleccionSinCartera {
  documentoId: string;
  clase: ClaseSinCartera;
}
