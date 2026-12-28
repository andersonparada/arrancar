/** Una copia ya cifrada por el servicio `respaldo`, esperando salir. */
export interface CopiaCifrada {
  /** `arrancar_<fecha>.tar.age` o `mensuales/arrancar_<fecha>.tar.age`. */
  ruta: string;
  bytes: number;
  /** La del paquete del que salió: dice de cuándo son los datos. */
  fecha: Date;
}

const NOMBRE_DE_COPIA = /^(mensuales\/)?arrancar_[0-9_-]+\.tar\.age$/;

export const esCopiaCifrada = (ruta: string): boolean => NOMBRE_DE_COPIA.test(ruta);

/** Dónde queda en el destino: las diarias y las mensuales aparte, para que cada una tenga su plazo. */
export function claveEnDestino(prefijo: string, ruta: string): string {
  const relativa = ruta.startsWith('mensuales/') ? ruta : `diarios/${ruta}`;
  return prefijo ? `${prefijo}/${relativa}` : relativa;
}

/** Primero las diarias y, de cada clase, la más nueva: si el tiempo no alcanza, sube lo que más importa. */
export function ordenDeSubida(copias: CopiaCifrada[]): CopiaCifrada[] {
  const esMensual = (copia: CopiaCifrada) => Number(copia.ruta.startsWith('mensuales/'));
  return [...copias].sort((a, b) => esMensual(a) - esMensual(b) || b.ruta.localeCompare(a.ruta));
}
