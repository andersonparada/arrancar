import { armarCheque, type ChequeArmado } from '../../dominio/impresion-de-cheque.js';
import { huellaDelFormato } from '../../dominio/formatos-de-cheque/huella-del-formato.js';
import type { FormatoDeCheque } from '../../dominio/formatos-de-cheque/tipos.js';

/** La hoja de prueba: los campos con datos de muestra, que el cliente dibuja con una regla y una cruz en el origen. */
export interface PruebaDeAlineacionDto {
  nombre: string;
  /** Si el formato ya pasó la prueba; una base de fábrica o de soporte nunca. El cliente advierte, no bloquea. */
  probado: boolean;
  /** La huella del formato que se imprime: es la que se manda al confirmar «quedó alineada». */
  huella: string;
  cheque: ChequeArmado;
  /** La separación de las marcas de la regla, en milímetros. */
  reglaMm: number;
}

export interface DatosDeLaHoja {
  nombre: string;
  probado: boolean;
  formato: FormatoDeCheque;
  fecha: string;
  lugar: string;
}

const BENEFICIARIO_DE_MUESTRA = 'PRUEBA — SIN VALOR';
const MONTO_DE_MUESTRA_EN_CENTAVOS = 123456;
const SEPARACION_DE_LA_REGLA_EN_MM = 10;

/** Arma la hoja de prueba con datos de muestra: no marca nada ni gasta cheques. */
export function armarHojaDePrueba({ nombre, probado, formato, fecha, lugar }: DatosDeLaHoja): PruebaDeAlineacionDto {
  const cheque = armarCheque(formato, {
    fecha,
    lugar,
    beneficiario: BENEFICIARIO_DE_MUESTRA,
    montoCentavos: MONTO_DE_MUESTRA_EN_CENTAVOS,
    concepto: 'Prueba de alineación',
    noNegociable: true,
    paraAbonoEnCuenta: formato.paraAbonoEnCuenta.visible,
  });
  return { nombre, probado, huella: huellaDelFormato(formato), cheque, reglaMm: SEPARACION_DE_LA_REGLA_EN_MM };
}
