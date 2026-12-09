/** Lo que toda cifra de la ley guarda para saber cuándo rige y cuál de sus correcciones vale. */
export interface ConVigencia {
  /** `AAAA-MM-DD`. */
  vigenteDesde: string;
  /** Una cifra mal cargada se corrige con otra fila de la misma vigencia y versión mayor. */
  version: number;
}

/** Cuál de dos filas de la misma cifra manda: la vigencia más reciente y, dentro de ella, la versión mayor. */
function mandaSobre(a: ConVigencia, b: ConVigencia): boolean {
  if (a.vigenteDesde !== b.vigenteDesde) return a.vigenteDesde > b.vigenteDesde;
  return a.version > b.version;
}

/**
 * La fila que rige en una fecha de entre las de **una misma cifra**: la vigencia más reciente que no pase de la fecha
 * y, dentro de ella, la versión mayor. `null` si la cifra aún no regía.
 */
export function vigenteA<F extends ConVigencia>(filas: readonly F[], fecha: string): F | null {
  let elegida: F | null = null;
  for (const fila of filas) {
    if (fila.vigenteDesde > fecha) continue;
    if (elegida === null || mandaSobre(fila, elegida)) elegida = fila;
  }
  return elegida;
}

/** De una tabla con varias cifras, la fila vigente de cada una en la fecha (`llaveDe` dice a qué cifra pertenece). */
export function vigentesA<F extends ConVigencia>(
  filas: readonly F[],
  fecha: string,
  llaveDe: (fila: F) => string,
): F[] {
  const porCifra = new Map<string, F[]>();
  for (const fila of filas) porCifra.set(llaveDe(fila), [...(porCifra.get(llaveDe(fila)) ?? []), fila]);
  return [...porCifra.values()]
    .map((delaCifra) => vigenteA(delaCifra, fecha))
    .filter((fila): fila is F => fila !== null);
}

/**
 * De una tabla que es **un conjunto completo** (la escala del art. 67), lo que rige en la fecha: la vigencia más reciente
 * que no pase de la fecha y, dentro de ella, la versión mayor de cada elemento. Una vigencia nueva reemplaza el conjunto
 * entero: quien quiera quitar un elemento carga la vigencia sin él. Una corrección (misma vigencia, versión mayor)
 * solo cambia los elementos que trae.
 */
export function conjuntoVigenteA<F extends ConVigencia>(
  filas: readonly F[],
  fecha: string,
  llaveDe: (fila: F) => string,
): F[] {
  const rigen = filas.filter((fila) => fila.vigenteDesde <= fecha);
  if (rigen.length === 0) return [];
  const vigencia = rigen.reduce((mayor, fila) => (fila.vigenteDesde > mayor ? fila.vigenteDesde : mayor), '');
  return vigentesA(
    rigen.filter((fila) => fila.vigenteDesde === vigencia),
    fecha,
    llaveDe,
  );
}
