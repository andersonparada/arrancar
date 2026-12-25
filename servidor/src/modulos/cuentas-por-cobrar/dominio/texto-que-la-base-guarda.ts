/** PostgreSQL no guarda el carácter nulo ni medio carácter suelto. */
export const laBaseLoGuarda = (texto: string): boolean => !texto.includes('\u0000') && !/\p{Surrogate}/u.test(texto);
