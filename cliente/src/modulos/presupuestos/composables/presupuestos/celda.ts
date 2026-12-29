import { aCentavos } from './montos';
import type { Fila } from './filas';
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
