import type { CargaDeLaEmpresa } from '../../servicios/carga-de-la-empresa.api';

/** `desconocida`: no se pudo ver la carga de la empresa; las acciones se ofrecen y el servidor decide. */
export type EstadoDeLaCarga = 'desconocida' | 'sin_fecha' | 'cerrada' | 'abierta';

export const estadoDeLaCarga = (carga: CargaDeLaEmpresa | null): EstadoDeLaCarga => {
  if (!carga) return 'desconocida';
  if (!carga.fechaDeInicio) return 'sin_fecha';
  return carga.cerrada ? 'cerrada' : 'abierta';
};

/** Se puede cargar, corregir o eliminar: con la carga abierta o, si no se sabe, lo que diga el servidor. */
export const sePuedeCapturar = (estado: EstadoDeLaCarga): boolean => estado === 'abierta' || estado === 'desconocida';

const EXPLICACIONES: Record<EstadoDeLaCarga, string | null> = {
  desconocida: null,
  sin_fecha:
    'La empresa todavía no tiene fecha de inicio. Defínala en la carga inicial de la empresa: los saldos se cargan al día anterior.',
  cerrada: 'La carga inicial ya se cerró: los saldos no se pueden agregar, corregir ni eliminar.',
  abierta: null,
};

export const explicacionDeLaCarga = (estado: EstadoDeLaCarga): string | null => EXPLICACIONES[estado];
