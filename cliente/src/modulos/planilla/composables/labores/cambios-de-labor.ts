import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiLabores } from '../../servicios/labores.api';
import type { FormaDeLabor, Labor } from '../../servicios/labores.tipos';
import { tituloDeForma } from './detalles-de-labor';

/** Corre la acción y avisa; si el servidor la rechaza, muestra su mensaje. @returns Si salió bien. */
async function intentar(accion: () => Promise<unknown>, exito: string): Promise<boolean> {
  const avisos = usarAvisos();
  try {
    await accion();
    avisos.exito(exito);
    return true;
  } catch (error) {
    avisos.error(error instanceof Error ? error.message : 'No se pudo hacer el cambio.');
    return false;
  }
}

async function confirmarYHacer(
  pregunta: { titulo: string; mensaje: string; textoConfirmar: string; peligroso?: boolean },
  accion: () => Promise<unknown>,
  exito: string,
): Promise<boolean> {
  return (await usarAvisos().confirmar(pregunta)) && intentar(accion, exito);
}

export function cambiarEstadoDeLabor(labor: Labor): Promise<boolean> {
  if (!labor.activo) return intentar(() => apiLabores.cambiarEstado(labor.id, true), 'Labor reactivada.');
  return confirmarYHacer(
    {
      titulo: 'Inactivar labor',
      mensaje: `¿Inactivar «${labor.nombre}»? Ya no se ofrecerá al anotar trabajo. Lo ya anotado no cambia.`,
      textoConfirmar: 'Inactivar',
    },
    () => apiLabores.cambiarEstado(labor.id, false),
    'Labor inactivada.',
  );
}

export function eliminarLabor(labor: Labor): Promise<boolean> {
  return confirmarYHacer(
    {
      titulo: 'Eliminar labor',
      mensaje: `¿Eliminar «${labor.nombre}» con sus formas de pago y precios? No se puede deshacer.`,
      textoConfirmar: 'Eliminar',
      peligroso: true,
    },
    () => apiLabores.eliminar(labor.id),
    'Labor eliminada.',
  );
}

export function cambiarEstadoDeForma(labor: Labor, forma: FormaDeLabor): Promise<boolean> {
  const cambiar = () => apiLabores.cambiarEstadoDeForma(labor.id, forma.id, !forma.activo);
  if (!forma.activo) return intentar(cambiar, 'Forma de pago reactivada.');
  return confirmarYHacer(
    {
      titulo: 'Inactivar forma de pago',
      mensaje: `¿Inactivar «${tituloDeForma(forma)}» de ${labor.nombre}? Ya no se ofrecerá al anotar trabajo.`,
      textoConfirmar: 'Inactivar',
    },
    cambiar,
    'Forma de pago inactivada.',
  );
}

export function eliminarForma(labor: Labor, forma: FormaDeLabor): Promise<boolean> {
  return confirmarYHacer(
    {
      titulo: 'Eliminar forma de pago',
      mensaje: `¿Eliminar «${tituloDeForma(forma)}» de ${labor.nombre}? No se puede deshacer.`,
      textoConfirmar: 'Eliminar',
      peligroso: true,
    },
    () => apiLabores.eliminarForma(labor.id, forma.id),
    'Forma de pago eliminada.',
  );
}
