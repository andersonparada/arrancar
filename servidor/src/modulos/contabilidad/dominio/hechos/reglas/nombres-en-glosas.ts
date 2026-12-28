/**
 * Cómo se lee en una glosa o en un motivo cada código de un evento: las partidas las lee el contador y van impresas en
 * el Libro Diario. Las partidas ya guardadas no se reescriben.
 */
const NOMBRES: Readonly<Record<string, string>> = {
  // Formas de pago, abono, reintegro
  cheque: 'cheque',
  nota_de_debito: 'nota de débito',
  nota_ligada: 'nota de débito ligada',
  cuenta_de_apertura: 'cuenta de apertura',
  cheque_de_apertura: 'cheque de la apertura',
  efectivo: 'efectivo',
  efectivo_sin_banco: 'efectivo sin banco',
  tarjeta: 'tarjeta',
  transferencia: 'transferencia',
  deposito: 'depósito',
  en_planilla: 'con la planilla',
  // Ajustes de notas de crédito
  no_recuperable: 'no se recuperará',
  diferencia_menor: 'diferencia menor',
  compensado_con_otra_cuenta: 'compensado con otra cuenta',
  // Anulación de un documento de compra
  error_de_captura: 'error de captura',
  fel_anulada_por_el_emisor: 'FEL anulada por el emisor',
  no_corresponde_a_la_empresa: 'no corresponde a la empresa',
  // Bajas de activos fijos
  venta: 'venta',
  destruccion: 'destrucción',
  robo: 'robo',
  extravio: 'extravío',
  donacion: 'donación',
  obsolescencia: 'obsolescencia',
  faltante_de_inventario: 'faltante de inventario',
  devuelto_al_dueno: 'devuelto a su dueño',
  // Pérdidas de Cultivos
  sequia: 'sequía',
  exceso_de_lluvia: 'exceso de lluvia',
  granizo: 'granizo',
  helada: 'helada',
  plaga: 'plaga',
  enfermedad: 'enfermedad',
  incendio: 'incendio',
  otra: 'otra causa',
  // Tipos de planilla
  ordinaria: 'ordinaria',
  complementaria: 'complementaria',
  finiquito: 'finiquito',
  vacaciones: 'vacaciones',
  bono_14: 'Bono 14',
};

/** El nombre de un código; uno que aún no esté aquí se lee sin guiones bajos. */
export const nombreEnGlosa = (codigo: string): string => NOMBRES[codigo] ?? codigo.replaceAll('_', ' ');
