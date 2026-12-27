/**
 * La clave con que el servidor reconoce un reintento. Mientras lo que se manda no cambie es la misma (se cayó la señal y
 * se vuelve a tocar Guardar); si cambia algo, o ya se guardó, es otra captura y lleva otra clave.
 */
export function crearClaveDeCaptura(nueva: () => string = () => crypto.randomUUID()) {
  let contenido = '';
  let clave = '';
  return {
    para(datos: unknown): string {
      const escrito = JSON.stringify(datos);
      if (!clave || escrito !== contenido) clave = nueva();
      contenido = escrito;
      return clave;
    },
    /** La captura quedó guardada: la siguiente, aunque diga lo mismo, es nueva. */
    usada(): void {
      clave = '';
    },
  };
}
