/**
 * La guía del subproducto con el ciclo cerrado se muestra cuando la empresa lo rechaza (`rechazar`). Con los demás
 * valores el servidor ya lo acepta y no hace falta guiar a otro camino.
 */
export const guiaTrasCierreActiva = (valor: string): boolean => valor === 'rechazar';

/** Los subproductos del cultivo por su nombre («Capote» o «Rechazo»); sin ninguno a la vista, «un subproducto». */
export function nombrarSubproductos(productos: readonly { papel: string; articuloNombre: string }[]): string {
  const nombres = new Set(productos.filter(({ papel }) => papel === 'subproducto').map((p) => p.articuloNombre));
  return [...nombres].map((nombre) => `«${nombre}»`).join(' o ') || 'un subproducto';
}
