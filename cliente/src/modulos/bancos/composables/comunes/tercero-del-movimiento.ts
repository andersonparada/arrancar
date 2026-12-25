import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { TerceroDeBancos } from '../../servicios/terceros-del-movimiento.api';

export const ETIQUETA_DE_TERCERO = 'Cliente, proveedor u otro';

export const AYUDA_SI_LO_PIDE =
  'La cuenta contable de este concepto pide decir de quién es el dinero. Puede guardar sin él: el auxiliar lo mostrará «sin tercero».';

/** Las opciones del selector; el que ya estaba guardado sigue apareciendo aunque hoy esté inactivo. */
export function opcionesDeTercero(
  terceros: readonly TerceroDeBancos[],
  guardado: { id: string | null; nombre: string | null },
): OpcionDeRegistro[] {
  const opciones: OpcionDeRegistro[] = [
    { valor: null, texto: 'Sin indicar' },
    ...terceros.map(({ id, nombreMostrar }) => ({ valor: id, texto: nombreMostrar })),
  ];
  if (guardado.id && !terceros.some(({ id }) => id === guardado.id)) {
    opciones.push({ valor: guardado.id, texto: guardado.nombre ?? 'El guardado' });
  }
  return opciones;
}

/** Lo que se manda al guardar: nada si no cambió (así no pide permiso ni toca lo guardado); `null` si se quitó. */
export const datosDeTercero = (edicion: {
  terceroId: string | null;
  terceroGuardado?: string | null;
}): { terceroId?: string | null } =>
  edicion.terceroId === (edicion.terceroGuardado ?? null) ? {} : { terceroId: edicion.terceroId };
