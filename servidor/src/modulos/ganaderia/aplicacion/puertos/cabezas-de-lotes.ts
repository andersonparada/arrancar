/** Las cabezas de un lote en una finca, al final de un día. */
export interface ExistenciaDeLote {
  localidadId: string;
  loteId: string;
  especie: string;
  categoria: string;
  finalidad: string;
  propiedad: string;
  porcentajePropio: string | null;
  cabezas: number;
}

/** Un movimiento de cabezas de un lote; el `tipo` de una línea de baja es el de su baja (venta, muerte…). */
export interface MovimientoDeCabezasDeLote {
  tipo: string;
  fecha: string;
  localidadId: string;
  loteId: string;
  especie: string;
  categoria: string;
  propiedad: string;
  causa: string | null;
  cabezas: number;
}

/**
 * La fuente de los lotes por cabezas para los reportes del hato: solo de las fincas que el operador ve, y por la finca
 * en que estaba el lote cada día.
 */
export interface CabezasDeLotes {
  existenciasEn(fecha: string): Promise<ExistenciaDeLote[]>;
  movimientosEntre(desde: string, hasta: string): Promise<MovimientoDeCabezasDeLote[]>;
}
