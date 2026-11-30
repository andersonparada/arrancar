import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { MONEDA_BASE } from '../../../core/monedas/dominio/moneda.js';
import type {
  CampoComparado,
  DiferenciaDeConciliacion,
  DocumentoConciliable,
  FilaConciliable,
} from './tipos-de-conciliacion.js';

const CAMPOS_DE_TEXTO = ['autorizacionFel', 'tipoDte', 'nitEmisor', 'serie', 'numero', 'fechaEmision'] as const;
const CAMPOS_DE_MONTO = ['total', 'iva', 'idp', 'otrosImpuestos'] as const;
type CampoDeMonto = (typeof CAMPOS_DE_MONTO)[number];

function textoIgual(arrancar: string | null, sat: string): boolean {
  return arrancar !== null && arrancar.toLowerCase() === sat.toLowerCase();
}

function diferencia(campo: CampoComparado, arrancar: string | null, sat: string): DiferenciaDeConciliacion {
  return { campo, arrancar, sat };
}

/**
 * Los datos que no coinciden entre el documento y el DTE. Los montos se comparan en centavos (el IVA con una diferencia
 * de centavos también se informa: manda el DTE); los textos, sin importar mayúsculas.
 */
export function diferenciasDeConciliacion(
  documento: DocumentoConciliable,
  fila: FilaConciliable,
): DiferenciaDeConciliacion[] {
  const deTexto = CAMPOS_DE_TEXTO.filter((campo) => !textoIgual(documento[campo], fila[campo])).map((campo) =>
    diferencia(campo, documento[campo], fila[campo]),
  );
  return [...deTexto, ...diferenciasDeMonto(documento, fila)];
}

/**
 * Los montos: en quetzales se comparan los cuatro; en otra moneda solo el total, en la moneda del documento (el IVA, el
 * IDP y los otros impuestos del documento están en quetzales y los del DTE en la moneda original). Si las monedas no
 * coinciden, el total se informa con la moneda de cada lado.
 */
function diferenciasDeMonto(documento: DocumentoConciliable, fila: FilaConciliable): DiferenciaDeConciliacion[] {
  if (documento.moneda !== fila.moneda) {
    return [
      {
        ...diferencia('total', documento.totalEnMoneda, fila.total),
        monedaArrancar: documento.moneda,
        monedaSat: fila.moneda,
      },
    ];
  }
  const enQuetzales = documento.moneda === MONEDA_BASE;
  const campos = enQuetzales ? CAMPOS_DE_MONTO : (['total'] as const);
  const valorDelDocumento = (campo: CampoDeMonto): string =>
    campo === 'total' ? documento.totalEnMoneda : documento[campo];
  return campos
    .filter((campo) => aCentavos(valorDelDocumento(campo)) !== aCentavos(fila[campo]))
    .map((campo) => diferencia(campo, valorDelDocumento(campo), fila[campo]));
}
