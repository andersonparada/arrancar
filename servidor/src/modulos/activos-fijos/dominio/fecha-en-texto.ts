/** `aaaa-mm-dd` como se lee en un mensaje: `dd/mm/aaaa`. */
export const fechaEnTexto = (fecha: string): string => fecha.split('-').reverse().join('/');
