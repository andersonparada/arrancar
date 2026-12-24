/** Las filas con que `planilla-embargos-base` escribe por SQL resoluciones y solicitudes. */
export interface Orden {
  id: string;
  localidadId: string;
  grupoDePagoId: string;
}

export const columnasDe = (empresaId: string, orden: Orden) => ({
  empresa_id: empresaId,
  descuento_id: orden.id,
  localidad_id: orden.localidadId,
  grupo_de_pago_id: orden.grupoDePagoId,
});

type Columnas = ReturnType<typeof columnasDe>;

export const DEVOLVER_LO_RETENIDO = {
  tipo: 'sobre_lo_retenido',
  destino_de_lo_retenido: 'devolver_al_trabajador',
  firmeza: 'consta',
};

export const LEVANTAMIENTO = {
  tipo: 'levantamiento',
  destino_de_lo_retenido: 'no_lo_dice',
  firmeza: 'consta',
  deja_de_retener_desde: '2026-03-12',
};

export const resolucionEnLaBase = (columnas: Columnas, cambios: Record<string, unknown> = {}) => ({
  ...columnas,
  tipo: 'reparto',
  sin_numero: true,
  fecha: '2026-03-10',
  recibida_el: '2026-03-12',
  recibida_por: 'Ana Pérez, oficina',
  ...cambios,
});

export const solicitudEnLaBase = (columnas: Columnas, cambios: Record<string, unknown> = {}) => ({
  ...columnas,
  tipo: 'alta_anterior',
  motivo: 'La orden llegó antes que las otras',
  ...cambios,
});
