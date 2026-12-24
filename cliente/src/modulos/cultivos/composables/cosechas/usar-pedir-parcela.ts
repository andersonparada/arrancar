import { usarSesion } from '@/modulos/core/almacenes/sesion';
import type { PedirParcela } from './parcela-de-la-cosecha';

/** Lo que la empresa eligió en `cultivos.cosechas.pedir_parcela`. */
export function usarPedirParcela(): () => PedirParcela {
  const sesion = usarSesion();
  return () => sesion.config<PedirParcela>('cultivos.cosechas.pedir_parcela', 'opcional');
}
