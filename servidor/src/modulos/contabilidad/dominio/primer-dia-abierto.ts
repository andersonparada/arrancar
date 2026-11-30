const dosCifras = (numero: number) => String(numero).padStart(2, '0');

/** Hasta cuántos meses se busca un período abierto: más allá es un error de datos, no un calendario. */
const MAXIMO_DE_MESES = 120;

/**
 * El primer día en que se puede escribir desde `fecha` (CT-P4): ella misma si su mes sigue abierto o, si ya cerró, el
 * primer día del siguiente mes abierto. Los meses que no existen todavía nacen abiertos. `cerrados` son los meses
 * (`AAAA-MM`) cerrados o definitivos; el período 13 no cuenta.
 */
export function primerDiaAbiertoDesde(fecha: string, cerrados: ReadonlySet<string>): string {
  let ejercicio = Number(fecha.slice(0, 4));
  let mes = Number(fecha.slice(5, 7));
  if (!cerrados.has(`${ejercicio}-${dosCifras(mes)}`)) return fecha;
  for (let paso = 0; paso < MAXIMO_DE_MESES; paso += 1) {
    mes += 1;
    if (mes > 12) {
      mes = 1;
      ejercicio += 1;
    }
    if (!cerrados.has(`${ejercicio}-${dosCifras(mes)}`)) return `${ejercicio}-${dosCifras(mes)}-01`;
  }
  throw new Error('No hay un período abierto cerca de la fecha.');
}
