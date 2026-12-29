import type { DocumentoNeutral } from '../../../core/contratos/facturacion-fel.contratos.js';
import { calcularDocumento } from '../documento/calculo.js';
import { aEscala } from '../documento/decimales.js';
import type { CertificacionLeida, DteLeido, LineaLeida } from './leer-dte.js';

/** Lo que el XML tiene que decir, sacado del documento y no del texto ya escrito. */
export function dteEsperado(documento: DocumentoNeutral): DteLeido {
  const calculado = calcularDocumento(documento);
  return {
    nitDelEmisor: documento.emisor.nit,
    establecimiento: String(documento.emisor.codigoDeEstablecimiento),
    tipo: documento.tipoDte,
    emitidoEn: documento.emitidoEn,
    moneda: 'GTQ',
    idDelReceptor: documento.receptor.identificacion,
    lineas: calculado.lineas.map((linea, indice) => ({
      descripcion: documento.lineas[indice]!.descripcion,
      cantidad: linea.cantidad,
      precioUnitario: linea.precioUnitario,
      descuento: linea.descuento,
      total: linea.total,
      iva: linea.impuesto?.montoImpuesto ?? '0',
    })),
    totalDeIva: calculado.totalDeIva ?? '0',
    granTotal: calculado.granTotal,
    autorizacionDeOrigen: documento.notaSobre?.autorizacion ?? '',
    certificacion: null,
  };
}

/** Los montos se comparan por su valor (`1120` es `1120.00`), sin ninguna tolerancia. */
const mismoValor = (a: string, b: string) => {
  const valor = aEscala(a, 10);
  return valor !== null && valor === aEscala(b, 10);
};

const CAMPOS_DE_TEXTO = [
  'nitDelEmisor',
  'establecimiento',
  'tipo',
  'emitidoEn',
  'moneda',
  'idDelReceptor',
  'autorizacionDeOrigen',
] as const;
const MONTOS_DE_LINEA = ['cantidad', 'precioUnitario', 'descuento', 'total', 'iva'] as const;

function diferenciasDeLinea(esperada: LineaLeida, recibida: LineaLeida, indice: number): string[] {
  const montos = MONTOS_DE_LINEA.filter((campo) => !mismoValor(esperada[campo], recibida[campo]));
  const texto = esperada.descripcion === recibida.descripcion ? [] : ['descripcion'];
  return [...texto, ...montos].map((campo) => `lineas.${indice}.${campo}`);
}

/** Un UUID es el mismo escrito en mayúsculas o en minúsculas. */
const conOrigenEnMayusculas = (dte: DteLeido): DteLeido => ({
  ...dte,
  autorizacionDeOrigen: dte.autorizacionDeOrigen.toUpperCase(),
});

/** Los campos en que lo recibido no dice lo mismo que lo esperado; vacío si coinciden. */
export function compararDte(deseado: DteLeido, llegado: DteLeido): string[] {
  const [esperado, recibido] = [conOrigenEnMayusculas(deseado), conOrigenEnMayusculas(llegado)];
  const textos = CAMPOS_DE_TEXTO.filter((campo) => esperado[campo] !== recibido[campo]);
  const montos = (['totalDeIva', 'granTotal'] as const).filter((c) => !mismoValor(esperado[c], recibido[c]));
  if (esperado.lineas.length !== recibido.lineas.length) return [...textos, 'lineas', ...montos];
  const lineas = esperado.lineas.flatMap((linea, i) => diferenciasDeLinea(linea, recibido.lineas[i]!, i));
  return [...textos, ...lineas, ...montos];
}

/** La serie y el número salen de la autorización; si no coinciden, solo se avisa (por confirmar). */
export function avisosDeCertificacion({ autorizacion, serie, numero }: CertificacionLeida): string[] {
  const hex = autorizacion.replaceAll('-', '');
  const siguientes = hex.slice(8, 16);
  const numeroEsperado = /^[0-9A-Fa-f]{8}$/.test(siguientes) ? String(BigInt(`0x${siguientes}`)) : null;
  return [
    ...(serie === hex.slice(0, 8) ? [] : ['La serie no corresponde a la autorización.']),
    ...(numero === numeroEsperado ? [] : ['El número no corresponde a la autorización.']),
  ];
}
