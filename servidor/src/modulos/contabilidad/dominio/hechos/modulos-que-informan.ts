/** Cómo se llama en los textos cada módulo que informa un saldo en la apertura. */
const NOMBRES: Record<string, string> = {
  'cuentas-por-pagar': 'Cuentas por pagar',
  'caja-chica': 'Caja chica',
  'cuentas-por-liquidar': 'Cuentas por liquidar',
  bancos: 'Bancos',
  inventarios: 'Inventarios',
  cultivos: 'Cultivos',
  planilla: 'Planilla',
};

export const nombreDeModulo = (clave: string): string => NOMBRES[clave] ?? clave;
