import { sql, type SQL, type SQLWrapper } from 'drizzle-orm';

/**
 * La fecha con que una fila del auxiliar cuenta en un saldo (CU-9d): la del hecho si es anterior al inicio de la empresa,
 * así lo anulado suma cero en todo corte; si no, su fecha contable. La RLS deja ver solo la carga de la empresa activa.
 */
export const fechaParaSaldosSql = (fecha: SQLWrapper, hecho: SQLWrapper): SQL =>
  sql`cultivos.fecha_para_saldos(${fecha}, ${hecho}, (select i.fecha_de_inicio from empresas.cargas_iniciales i))`;
