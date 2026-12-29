import { aCentavos } from './montos';
import { filasDe, type Fila } from './filas';
import type { DatosRenglon, Renglon } from '../../servicios/presupuestos.api';

/** Qué hay que pedirle al servidor cuando se cambia una casilla. */
export type AccionDeCelda =
  | { tipo: 'nada' }
  | { tipo: 'crear'; datos: DatosRenglon }
  | { tipo: 'cambiar'; renglonId: string; datos: DatosRenglon }
  | { tipo: 'quitar'; renglonId: string };

const datosDeCelda = (fila: Fila, mes: string, monto: string): DatosRenglon => {
  const { rubroId, descripcion, mesesParaPagar } = fila;
  return { rubroId, mes, descripcion, mesesParaPagar, cantidad: null, costoUnitario: null, monto };
};

function accionSobre(renglon: Renglon, datos: DatosRenglon, texto: string): AccionDeCelda {
  if (texto === '') return { tipo: 'quitar', renglonId: renglon.id };
  if (aCentavos(texto) === aCentavos(renglon.montoVigente)) return { tipo: 'nada' };
  return { tipo: 'cambiar', renglonId: renglon.id, datos };
}

/** Una casilla vaciada quita el renglón; una nueva con monto lo crea; lo mismo de antes no hace nada. */
export function accionDeCelda(fila: Fila, mes: string, escrito: string): AccionDeCelda {
  const texto = escrito.trim();
  const datos = datosDeCelda(fila, mes, texto);
  const renglon = fila.celdas[mes];
  if (renglon) return accionSobre(renglon, datos, texto);
  return texto === '' ? { tipo: 'nada' } : { tipo: 'crear', datos };
}

/**
 * La línea como está cuando al guardado le toca el turno, que puede no ser como se veía al escribir (`antes`). El
 * renglón de la casilla se sigue por su id; si no había o ya no está, vale el que ahora tenga la línea, salvo que al
 * escribir ya fuera de otra línea igual.
 */
export function filaAlGuardar(
  vista: Fila,
  mes: string,
  { antes, ahora }: { antes: readonly Renglon[]; ahora: readonly Renglon[] },
): Fila {
  const visto = vista.celdas[mes];
  const seguido = visto && ahora.find((r) => r.id === visto.id);
  const enLaLinea = filasDe(ahora).find((f) => f.clave === vista.clave)?.celdas[mes];
  const esDeOtra = antes.some((r) => r.id !== visto?.id && r.id === enLaLinea?.id);
  const renglon = seguido ?? (esDeOtra ? undefined : enLaLinea);
  return { ...vista, celdas: { ...vista.celdas, [mes]: renglon } };
}

/**
 * Los renglones que hoy son de la línea, para quitarla entera: los que se veían al pedirlo y los que un guardado que
 * todavía iba en camino le haya creado.
 */
export function renglonesPorQuitar(
  vista: Fila,
  { antes, ahora }: { antes: readonly Renglon[]; ahora: readonly Renglon[] },
): Renglon[] {
  const meses = new Set([...Object.keys(vista.celdas), ...ahora.map((r) => r.mes)]);
  return [...meses].sort().flatMap((mes) => filaAlGuardar(vista, mes, { antes, ahora }).celdas[mes] ?? []);
}
