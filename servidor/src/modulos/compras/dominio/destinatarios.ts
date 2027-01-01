/** Los correos ya registrados del proveedor: nunca se escribe una dirección a mano para enviar. */
export interface CorreosRegistrados {
  terceroId: string;
  nombre: string;
  correo: string | null;
  contactos: readonly { id: string; nombre: string; correo: string | null }[];
}

export interface DestinatarioPosible {
  origen: 'tercero' | 'contacto';
  origenId: string;
  nombre: string;
  direccion: string;
}

export function destinatariosDe(proveedor: CorreosRegistrados): DestinatarioPosible[] {
  const principal = proveedor.correo
    ? [
        {
          origen: 'tercero' as const,
          origenId: proveedor.terceroId,
          nombre: proveedor.nombre,
          direccion: proveedor.correo,
        },
      ]
    : [];
  const contactos = proveedor.contactos.flatMap((c) =>
    c.correo ? [{ origen: 'contacto' as const, origenId: c.id, nombre: c.nombre, direccion: c.correo }] : [],
  );
  return [...principal, ...contactos];
}
