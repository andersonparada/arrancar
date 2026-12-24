import { nombreDe, tarjetasQueViajan, type DiaEnEdicion, type TarjetaEnEdicion } from './edicion-del-dia';

/**
 * Las personas viajan siempre por nombre, también dentro de cada labor: el reparto de un total sigue ese orden y, si
 * cambiara entre un guardado y el siguiente, las centésimas sobrantes pasarían de una persona a otra.
 */
export function porNombre(dia: DiaEnEdicion): Map<string, number> {
  const ordenadas = [...dia.personas].sort(
    (a, b) => nombreDe(a).localeCompare(nombreDe(b), 'es') || a.codigo.localeCompare(b.codigo, 'es'),
  );
  return new Map(ordenadas.map((p, posicion) => [p.ref, posicion]));
}

export function tarjetasOrdenadas(dia: DiaEnEdicion, tarjetas = tarjetasQueViajan(dia)): TarjetaEnEdicion[] {
  const orden = porNombre(dia);
  return tarjetas.map((tarjeta) => ({
    ...tarjeta,
    renglones: [...tarjeta.renglones].sort((a, b) => orden.get(a.ref)! - orden.get(b.ref)!),
  }));
}
