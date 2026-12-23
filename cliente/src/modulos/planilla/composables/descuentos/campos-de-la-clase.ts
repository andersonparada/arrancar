import {
  FORMAS_DE_DESCUENTO,
  type ClaseDeDescuento,
  type FormaDeDescuento,
  type SubtipoDeDeuda,
  type TipoDeConstancia,
} from '../../servicios/descuentos.tipos';

/** Qué campos lleva y exige cada clase de descuento. */
export interface CamposDeLaClase {
  esEmbargo: boolean;
  esAlimentos: boolean;
  /** Anticipos y deudas con el patrono siempre llevan monto total (para saber el saldo). */
  montoTotalObligatorio: boolean;
  /** Los voluntarios exigen la autorización escrita; el anticipo y los daños la usan solo para un plazo menor. */
  autorizacion: 'obligatoria' | 'opcional' | 'no';
  tieneBeneficiario: boolean;
  /** La deuda con el patrono pide de qué es y el documento que la respalda (CT arts. 61, 62 y 99). */
  conConstancia: boolean;
  /** Lo sindical y lo voluntario: el papel que lo pide, del que se anota el número o la fecha. */
  papel: TipoDeConstancia | null;
}

/** Las retenciones a favor de un tercero que llevan beneficiario: es un pasivo con un acreedor concreto (CT arts. 61, 96 y 97). */
const CON_BENEFICIARIO: ClaseDeDescuento[] = ['prestamo_de_tercero', 'cuota_sindical', 'otro_voluntario'];

export const PAPEL_POR_CLASE: Partial<Record<ClaseDeDescuento, TipoDeConstancia>> = {
  cuota_sindical: 'solicitud_del_sindicato',
  prestamo_de_tercero: 'autorizacion_del_trabajador',
  otro_voluntario: 'autorizacion_del_trabajador',
};

/** La cuota sindical o de cooperativa acepta cualquiera de los dos papeles (§37.23, punto 7). */
export const PAPELES_DE_LA_CUOTA: TipoDeConstancia[] = ['solicitud_del_sindicato', 'autorizacion_del_trabajador'];

/** Los voluntarios exigen la autorización escrita; la deuda con el patrono lleva en cambio su subtipo y su constancia. */
const VOLUNTARIOS: ClaseDeDescuento[] = ['prestamo_de_tercero', 'otro_voluntario'];

/** Los voluntarios la exigen; el anticipo y la deuda por daños la usan solo para un plazo menor (CT art. 99). */
function autorizacionDe(
  clase: ClaseDeDescuento | null,
  subtipo: SubtipoDeDeuda | null,
): CamposDeLaClase['autorizacion'] {
  if (clase !== null && VOLUNTARIOS.includes(clase)) return 'obligatoria';
  const porDanos = clase === 'deuda_con_el_patrono' && subtipo === 'danos';
  return clase === 'anticipo' || porDanos ? 'opcional' : 'no';
}

export function camposDeLaClase(
  clase: ClaseDeDescuento | null,
  subtipo: SubtipoDeDeuda | null = null,
): CamposDeLaClase {
  const esAlimentos = clase === 'embargo_alimentos';
  const esEmbargo = esAlimentos || clase === 'embargo_comun';
  return {
    esEmbargo,
    esAlimentos,
    montoTotalObligatorio: clase === 'anticipo' || clase === 'deuda_con_el_patrono',
    autorizacion: autorizacionDe(clase, subtipo),
    conConstancia: clase === 'deuda_con_el_patrono',
    papel: (clase && PAPEL_POR_CLASE[clase]) || null,
    tieneBeneficiario: esEmbargo || (clase !== null && CON_BENEFICIARIO.includes(clase)),
  };
}

/**
 * Las formas que se ofrecen: el vale del período solo en un anticipo y con los vales activados (o si el descuento ya lo es,
 * para poder verlo al corregirlo).
 */
export const formasDeLaClase = (
  clase: ClaseDeDescuento | null,
  datos: { vales: boolean; actual: FormaDeDescuento },
): FormaDeDescuento[] =>
  FORMAS_DE_DESCUENTO.filter(
    (forma) => forma !== 'vale_del_periodo' || (clase === 'anticipo' && (datos.vales || datos.actual === forma)),
  );

/** Cómo se pide la autorización escrita: obligatoria en los voluntarios; en el anticipo y los daños, solo para un plazo menor. */
export function textoDeLaAutorizacion(
  autorizacion: CamposDeLaClase['autorizacion'],
  porDanos: boolean,
): { etiqueta: string; descripcion: string } {
  if (autorizacion === 'obligatoria') {
    return {
      etiqueta: 'Tengo la autorización escrita de la persona',
      descripcion: 'Obligatoria (Código de Trabajo, art. 61): guarde el documento firmado.',
    };
  }
  if (porDanos) {
    return {
      etiqueta: 'La persona pidió por escrito pagar en menos planillas',
      descripcion: 'Opcional. Márquelo solo si hace falta un plazo menor y consta por escrito.',
    };
  }
  return {
    etiqueta: 'La persona pidió por escrito descontarlo en menos períodos del mínimo',
    descripcion: 'Solo si hace falta un plazo menor.',
  };
}
