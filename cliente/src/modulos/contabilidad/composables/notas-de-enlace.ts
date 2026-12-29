import type { RolDeEnlace } from '../servicios/enlaces.api';
import { AYUDA_DE_LLAVE } from './ayudas-de-enlaces';
import { textoDeCuentasAdmitidas } from './cuentas-del-rol';
import type { FilaDeEnlace } from './edicion-de-enlaces';

/** Lo que se dice bajo el nombre de una fila: qué admite (si difiere del rol), qué pasa sin cuenta y su ayuda. */
export function notasDeLaFila(rol: RolDeEnlace, fila: FilaDeEnlace): string[] {
  const admitidas = textoDeCuentasAdmitidas(rol, fila.llave);
  const notas = [
    fila.enlace?.aviso ? `Aviso: ${fila.enlace.aviso}` : null,
    admitidas === textoDeCuentasAdmitidas(rol, null) ? null : admitidas,
    !fila.enlace && fila.siFalta ? `Sin cuenta propia, ${fila.siFalta}.` : null,
    AYUDA_DE_LLAVE[`${rol.rol}|${fila.llave}`] ?? null,
  ];
  return notas.filter((nota): nota is string => nota !== null);
}
