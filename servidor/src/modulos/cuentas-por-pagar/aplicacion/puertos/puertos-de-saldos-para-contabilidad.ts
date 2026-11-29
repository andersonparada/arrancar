/** Qué corte y de qué empresa se calculan los saldos que Contabilidad pide. */
export interface CorteParaContabilidad {
  empresaId: string;
  /** `AAAA-MM-DD`: el último día que cuenta. */
  corte: string;
  /** La fecha de inicio de la empresa (decide desde cuándo cuenta un documento del libro); `null` si aún no tiene. */
  fechaDeInicio: string | null;
}

/** Lo que se le debe a un proveedor al corte (neto de retenciones) y las retenciones por practicar de sus saldos iniciales. */
export interface SaldoDeProveedorParaContabilidad {
  proveedorId: string;
  /** El tercero del proveedor: el auxiliar de la línea contable. */
  terceroId: string;
  /** La categoría del proveedor en Terceros: la llave del enlace de Proveedores; `null` si no tiene. */
  categoriaId: string | null;
  nombre: string;
  /** Cargos menos notas con saldo al corte, en centavos; positivo = se le debe. */
  netoCentavos: number;
  /** Las de los saldos iniciales que aún tienen saldo al corte. */
  retencionesPorPracticarCentavos: number;
  /** Las de los saldos iniciales ya pagados al corte: no entran en la apertura, solo se avisan (por decidir con el contador). */
  retencionesDeSaldosPagadosCentavos: number;
}

/** Los saldos por proveedor para la apertura y las cuadraturas. Corre dentro de la transacción de quien pregunta. */
export interface ConsultasDeSaldosParaContabilidad {
  porProveedor(corte: CorteParaContabilidad): Promise<SaldoDeProveedorParaContabilidad[]>;
}
