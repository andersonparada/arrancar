import type {
  AvisoDePago,
  ConstanciaDeEntrega,
  DestinoDelFaltante,
  EstadoDelPago,
  EstadoDelRetiro,
  FormaDePago,
  FormaDeRetiro,
} from '../../servicios/pagos.tipos';

type Tono = 'campo' | 'trigo' | 'tierra' | 'rojo';

export const NOMBRES_DE_FORMA_DE_PAGO: Record<FormaDePago, string> = {
  transferencia: 'Transferencia',
  cheque: 'Cheque',
  efectivo: 'Efectivo de un retiro',
  efectivo_sin_banco: 'Efectivo sin banco',
};

export const NOMBRES_DE_ESTADO_DE_PAGO: Record<EstadoDelPago, string> = { vigente: 'Vigente', anulado: 'Anulado' };
export const TONOS_DE_ESTADO_DE_PAGO: Record<EstadoDelPago, Tono> = { vigente: 'campo', anulado: 'rojo' };

export const NOMBRES_DE_ESTADO_DE_RETIRO: Record<EstadoDelRetiro, string> = {
  abierto: 'Abierto',
  liquidado: 'Liquidado',
  anulado: 'Anulado',
};
export const TONOS_DE_ESTADO_DE_RETIRO: Record<EstadoDelRetiro, Tono> = {
  abierto: 'trigo',
  liquidado: 'campo',
  anulado: 'rojo',
};

export const NOMBRES_DE_FORMA_DE_RETIRO: Record<FormaDeRetiro, string> = {
  cheque: 'Cheque a nombre del custodio',
  nota_de_debito: 'Nota de débito (retiro en el banco)',
};

export const NOMBRES_DE_CONSTANCIA: Record<ConstanciaDeEntrega, string> = { firma: 'Firmó', huella: 'Puso huella' };

export const NOMBRES_DE_DESTINO_DEL_FALTANTE: Record<DestinoDelFaltante, string> = {
  cuenta_por_cobrar_al_custodio: 'Se le cobra al custodio',
  perdida: 'Se registra como pérdida',
};

/** Cómo se dice cada aviso de un pago; `detalle` es la persona o el dato que el servidor manda. */
const TEXTOS_DE_AVISO: Record<string, (detalle: string) => string> = {
  cuenta_reciente: (d) =>
    `La cuenta bancaria de ${d} se cambió hace pocos días. Confirme con la persona que la cuenta es suya antes de cargar el archivo al banco.`,
  cuenta_repetida: (d) =>
    `La cuenta de ${d} la comparte otra persona de la empresa. Revise que no sea un error o un fraude.`,
  cuenta_cambiada_despues_del_pago: (d) =>
    `La cuenta de ${d} se cambió después de hacer este pago: el dinero iría a una cuenta que nadie vio al pagar.`,
  bancarizacion_por_recibo: (d) =>
    `El pago a ${d} llega al monto desde el cual conviene pagar por el banco. Considere transferencia o cheque.`,
  requiere_aprobacion_en_bancos: (d) =>
    `Este movimiento necesita ${d} ${d === '1' ? 'aprobación' : 'aprobaciones'} en el banco antes de salir.`,
  retiro_con_separacion_estricta: () =>
    'Este retiro pasa por aprobación en el banco: liquidarlo con faltante o anularlo lo harán otras personas, sin excepción.',
};

/** Los avisos cuyo detalle ya es una frase completa del servidor. */
const CODIGOS_CON_FRASE = new Set([
  'aprobo_y_paga',
  'retiro_sin_separacion_de_funciones',
  'aviso_de_bancos',
  'registra_y_paga',
  'condona_quien_registro',
  'deshace_su_entrega',
  'condonacion_puede_ser_salario',
]);

/** El texto de un aviso para mostrarlo; un código desconocido muestra lo que mandó el servidor. */
export function textoDelAvisoDePago(aviso: AvisoDePago): string {
  if (CODIGOS_CON_FRASE.has(aviso.codigo)) return aviso.detalle;
  const texto = TEXTOS_DE_AVISO[aviso.codigo];
  return texto ? texto(aviso.detalle) : aviso.detalle;
}

/** Los textos de los avisos sin repetir (un mismo aviso para la misma persona sale una vez). */
export function textosDeAvisos(avisos: readonly AvisoDePago[]): string[] {
  return [...new Set(avisos.map(textoDelAvisoDePago))];
}
