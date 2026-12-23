import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiCatalogosDeCultivos } from '../../servicios/catalogos-de-cultivos.api';

/**
 * Al encender Ganadería se activa lo del silo y el forraje: se dice una sola vez, en una línea (la primera pantalla de
 * Cultivos que lo pida). `alActivar` vuelve a traer la lista que se esté viendo.
 */
export function usarAvisoDeGanado(alActivar?: () => unknown): void {
  const sesion = usarSesion();
  if (!sesion.moduloActivo('ganaderia') || !sesion.puede('cultivos.cultivos.ver')) return;
  const avisos = usarAvisos();
  void apiCatalogosDeCultivos.avisoDeGanado().then(
    ({ aviso }) => {
      if (!aviso) return;
      avisos.info(aviso);
      void alActivar?.();
    },
    // Es solo un aviso: si falla, el servidor lo vuelve a ofrecer y la pantalla sigue igual.
    () => undefined,
  );
}
