/** Un renglón del presupuesto tal como lo ve quien tiene `costos.ver`; el dinero viaja como texto. */
export interface RenglonDePresupuestoDto {
  id: string;
  cicloId: string;
  rubroId: string;
  rubroNombre: string;
  tipoDeLaborId: string | null;
  tipoDeLaborNombre: string | null;
  articuloId: string | null;
  articuloNombre: string | null;
  concepto: string;
  mes: string;
  cantidad: string | null;
  unidad: string | null;
  costoUnitario: string | null;
  monto: string;
}

/** Lo que se recibe para guardar un renglón, ya validado en su forma. */
export interface SolicitudDeRenglon {
  rubroId: string;
  tipoDeLaborId: string | null;
  articuloId: string | null;
  concepto: string;
  mes: string;
  cantidad: string | null;
  unidad: string | null;
  costoUnitario: string | null;
  monto: string | null;
}

/** Una fila del Excel del presupuesto: el renglón con el ciclo por su código. */
export interface FilaDePresupuestoDto extends SolicitudDeRenglon {
  cicloId: string;
  cicloCodigo: string;
  rubroNombre: string;
  tipoDeLaborNombre: string | null;
  articuloNombre: string | null;
}

/** Lo que se recibe para copiar el presupuesto de otro ciclo. */
export interface SolicitudDeCopiaDePresupuesto {
  desdeCicloId: string;
}
