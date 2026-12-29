/** Por qué se llegó a «sin permiso»: lista cerrada; cualquier otro valor de la dirección cae al texto genérico (S-7). */
export type MotivoSinPermiso = 'modulo' | 'permiso' | 'funcion';

/** Lo que se muestra al operador; nunca sale de la dirección, solo de esta lista y de la sesión. */
export interface TextoSinPermiso {
  titulo: string;
  descripcion: string;
}

const SIN_CONTACTO = 'Comuníquese con quien le vendió el servicio.';

/** Devuelve el motivo si es uno de la lista cerrada; si no, `permiso`. */
export function motivoDeSinPermiso(valor: unknown): MotivoSinPermiso {
  return valor === 'modulo' || valor === 'funcion' ? valor : 'permiso';
}

/** Los textos de cada motivo. `contacto` viene de la configuración de la sesión y se muestra como texto, nunca como HTML. */
export function textoDeSinPermiso(motivo: MotivoSinPermiso, contacto: unknown): TextoSinPermiso {
  if (motivo === 'permiso') {
    return {
      titulo: 'No tiene acceso a esta sección',
      descripcion: 'Si la necesita, pídale al dueño de la cuenta que le asigne el permiso.',
    };
  }
  if (motivo === 'funcion') {
    return {
      titulo: 'Esta función está apagada',
      descripcion: 'Su empresa no la tiene encendida. El dueño de la cuenta decide si se enciende.',
    };
  }
  const medio = typeof contacto === 'string' && contacto.trim() ? contacto.trim() : '';
  return {
    titulo: 'Este módulo no está activo',
    descripcion: `Este módulo no está activo en su cuenta. Para activarlo comuníquese con soporte: ${medio || SIN_CONTACTO}`,
  };
}
