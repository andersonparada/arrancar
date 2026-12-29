/** Lo que se pregunta antes de cambiar o eliminar una receta. */
export const CONFIRMAR_CAMBIO_DE_FORMA = {
  titulo: 'Cambiar la forma de hacerlo',
  mensaje:
    'La receta actual queda inactiva y se crea una copia sin publicar, con la otra forma de hacerlo. Los lotes ya hechos no cambian.',
  textoConfirmar: 'Cambiar',
};

export function confirmacionDeCambio({ activa, nombre }: { activa: boolean; nombre: string }) {
  const verbo = activa ? 'Inactivar' : 'Reactivar';
  const queda = activa ? 'deja de ofrecerse' : 'vuelve a ofrecerse';
  return { titulo: `${verbo} receta`, mensaje: `«${nombre}» ${queda} para anotar lotes.`, textoConfirmar: verbo };
}

export const confirmacionDeEliminar = ({ nombre }: { nombre: string }) => ({
  titulo: 'Eliminar receta',
  mensaje: `Se elimina «${nombre}» con todas sus versiones. Si ya se usó, no se puede: inactívela.`,
  textoConfirmar: 'Eliminar',
  peligroso: true,
});
