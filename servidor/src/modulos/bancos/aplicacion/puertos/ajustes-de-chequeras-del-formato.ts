/** El ajuste fino de una chequera que usa un formato; sin serie ni nombre de empresa. */
export interface AjusteDeChequeraDelFormato {
  chequeraId: string;
  empresaId: string;
  ajuste: Record<string, unknown>;
}

/**
 * Las chequeras con ajuste fino que usan un formato de la cuenta, **de todas las empresas de la cuenta** (S-1): la RLS de
 * `chequeras` solo deja ver las de la empresa activa, así que la lectura la hace una función `security definer` de solo
 * lectura (`bancos.ajustes_que_dependen_del_formato`). Un formato que no es de la cuenta de la transacción no devuelve nada.
 */
export interface AjustesDeChequerasDelFormato {
  de(formatoId: string): Promise<AjusteDeChequeraDelFormato[]>;
}
