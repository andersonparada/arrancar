import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { DatoInvalido } from '../../../core/compartido/dominio/errores.js';
import { etiquetaDe, type DocumentoPorCobrar } from '../documento-por-cobrar.js';

/** La retención sobre un saldo inicial (§8.9 de cartera): no hay documento en el Libro, se guarda con su referencia. */
const TIPOS_QUE_LA_ADMITEN: readonly string[] = ['factura', 'factura_cambiaria', 'nota_de_debito'];
const MAXIMO_DE_LA_REFERENCIA = 60;

export const admiteRetencionDeSaldoInicial = ({ origen, tipo }: Pick<DocumentoPorCobrar, 'origen' | 'tipo'>): boolean =>
  origen === 'saldo_inicial' && TIPOS_QUE_LA_ADMITEN.includes(tipo);

/** Serie y número del documento; si juntos no caben, solo el número. */
export function referenciaDelSaldo(documento: Pick<DocumentoPorCobrar, 'serie' | 'numero'>): string {
  const completa = etiquetaDe(documento);
  return completa.length > MAXIMO_DE_LA_REFERENCIA ? documento.numero : completa;
}

export class BaseMayorQueElDocumento extends DatoInvalido {
  readonly codigo = 'base_mayor_que_el_documento';

  constructor(campo: string, totalCentavos: number) {
    super(`La base de la retención no puede pasar del total del documento (Q${deCentavos(totalCentavos)}).`, { campo });
  }
}

export class RetencionSinDocumentoElegido extends DatoInvalido {
  readonly codigo = 'retencion_sin_documento_elegido';

  constructor(indice: number) {
    super('Diga de qué factura o nota de débito de saldo inicial es esta retención.', {
      campo: `retenciones.${indice}.cargoId`,
    });
  }
}

export class RetencionRepetidaEnElSaldo extends DatoInvalido {
  readonly codigo = 'retencion_repetida';

  constructor(campo: string, documento: string) {
    super(`${documento} ya tiene una retención vigente de esa clase: descuente esa en vez de registrar otra.`, {
      campo,
    });
  }
}

/** Lo que hace falta para avisar sobre una retención de saldo inicial; dinero en centavos. */
export interface RetencionPorAvisar {
  impuesto: 'iva' | 'isr';
  montoCentavos: number;
  fechaEmision: string;
  totalCentavos: number;
  saldoAlInicioCentavos: number;
  fechaDeInicio: string | null;
  /** La referencia del documento y la que trae la retención ya registrada (`null` si es nueva). */
  referenciaDelDocumento: string;
  referenciaDeLaRetencion: string | null;
}

const mesDe = (fecha: string): string => `${fecha.slice(5, 7)}/${fecha.slice(0, 4)}`;

function avisoDeDobleRebaja({ totalCentavos, saldoAlInicioCentavos, montoCentavos }: RetencionPorAvisar): string[] {
  const diferencia = totalCentavos - saldoAlInicioCentavos;
  if (diferencia < montoCentavos) return [];
  return [
    `El saldo que cargó es menor que el total del documento en Q${deCentavos(diferencia)}. Si esa diferencia ya incluye esta retención, no la registre otra vez.`,
  ];
}

function avisoDelImpuesto({ impuesto, fechaEmision, fechaDeInicio }: RetencionPorAvisar): string[] {
  if (fechaDeInicio === null) return [];
  if (impuesto === 'iva') {
    return [
      `Esta retención es de un documento de ${mesDe(fechaEmision)}, anterior a la fecha de inicio. Antes de restarla en otro mes, confirme con su contador que no se acreditó ya.`,
    ];
  }
  if (fechaEmision.slice(0, 7) >= fechaDeInicio.slice(0, 7)) return [];
  return [
    `Esta retención baja la deuda, pero no entra en ningún ISR mensual de Arrancar: el documento es de ${mesDe(fechaEmision)}. Si ese ISR ya se pagó completo, revise con su contador si rectifica o pide la devolución.`,
  ];
}

function avisoDeReferencia({ referenciaDeLaRetencion: suya, referenciaDelDocumento }: RetencionPorAvisar): string[] {
  if (suya === null || suya.trim().toUpperCase() === referenciaDelDocumento.toUpperCase()) return [];
  return [
    `La referencia de la retención («${suya}») no es la del documento (${referenciaDelDocumento}): revise que sea de él.`,
  ];
}

/** Lo que el usuario debe saber; nada de esto bloquea. */
export const avisosDeRetencionInicial = (retencion: RetencionPorAvisar): string[] => [
  ...avisoDeReferencia(retencion),
  ...avisoDeDobleRebaja(retencion),
  ...avisoDelImpuesto(retencion),
];
