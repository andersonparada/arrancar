/**
 * La guía del subproducto con el ciclo cerrado se muestra cuando la empresa lo rechaza (`rechazar`). Con los demás
 * valores el servidor ya lo acepta y no hace falta guiar a otro camino.
 */
export const guiaTrasCierreActiva = (valor: string): boolean => valor === 'rechazar';
