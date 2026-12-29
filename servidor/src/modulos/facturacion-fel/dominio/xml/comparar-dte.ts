import type { DocumentoNeutral } from '../../../core/contratos/facturacion-fel.contratos.js';
import { claveDeFrase, type Frase } from '../catalogo-de-la-sat/frases.js';
import { calcularDocumento, deCentavosDecimales, type DocumentoCalculado } from '../documento/calculo.js';
import { aEscala } from '../documento/decimales.js';
import type { AbonoLeido, CertificacionLeida, DteLeido, LineaLeida } from './leer-dte.js';

function lineasEsperadas(documento: DocumentoNeutral, calculado: DocumentoCalculado): LineaLeida[] {
  return calculado.lineas.map((linea, indice) => ({
    descripcion: documento.lineas[indice]!.descripcion,
    cantidad: linea.cantidad,
    precioUnitario: linea.precioUnitario,
    descuento: linea.descuento,
    total: linea.total,
    montoGravable: linea.impuesto?.montoGravable ?? '0',
    iva: linea.impuesto?.montoImpuesto ?? '0',
  }));
}

/** Lo que el XML tiene que decir, sacado del documento y no del texto ya escrito. */
export function dteEsperado(documento: DocumentoNeutral, frases: readonly Frase[]): DteLeido {
  const calculado = calcularDocumento(documento);
  return {
    nitDelEmisor: documento.emisor.nit,
    establecimiento: String(documento.emisor.codigoDeEstablecimiento),
    tipo: documento.tipoDte,
    emitidoEn: documento.emitidoEn,
    moneda: 'GTQ',
    idDelReceptor: documento.receptor.identificacion,
    nombreDelReceptor: documento.receptor.nombre,
    frases: frases.map(claveDeFrase).sort(),
    abonos: documento.abonos.map(({ numero, venceEl, montoCentavos }) => ({
      numero: String(numero),
      venceEl,
      monto: deCentavosDecimales(montoCentavos),
    })),
    lineas: lineasEsperadas(documento, calculado),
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
const MONTOS_DE_LINEA = ['cantidad', 'precioUnitario', 'descuento', 'total', 'montoGravable', 'iva'] as const;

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

const mismoAbono = (a: AbonoLeido, b: AbonoLeido | undefined) =>
  a.numero === b?.numero && a.venceEl === b.venceEl && mismoValor(a.monto, b.monto);

function diferenciasDeListas(esperado: DteLeido, recibido: DteLeido): string[] {
  const { abonos, frases } = esperado;
  const mismosAbonos =
    abonos.length === recibido.abonos.length && abonos.every((abono, i) => mismoAbono(abono, recibido.abonos[i]));
  return [...(frases.join() === recibido.frases.join() ? [] : ['frases']), ...(mismosAbonos ? [] : ['abonos'])];
}

/** Los campos en que lo recibido no dice lo mismo que lo esperado; vacío si coinciden. */
export function compararDte(deseado: DteLeido, llegado: DteLeido): string[] {
  const [esperado, recibido] = [conOrigenEnMayusculas(deseado), conOrigenEnMayusculas(llegado)];
  const textos = CAMPOS_DE_TEXTO.filter((campo) => esperado[campo] !== recibido[campo]);
  const montos = (['totalDeIva', 'granTotal'] as const).filter((c) => !mismoValor(esperado[c], recibido[c]));
  const cabecera = [...textos, ...diferenciasDeListas(esperado, recibido)];
  if (esperado.lineas.length !== recibido.lineas.length) return [...cabecera, 'lineas', ...montos];
  const lineas = esperado.lineas.flatMap((linea, i) => diferenciasDeLinea(linea, recibido.lineas[i]!, i));
  return [...cabecera, ...lineas, ...montos];
}

/** El certificador puede poner el nombre que tiene la SAT (por confirmar con su manual): se avisa, no se detiene. */
export const avisosDelReceptor = (esperado: DteLeido, recibido: DteLeido): string[] =>
  esperado.nombreDelReceptor === recibido.nombreDelReceptor ? [] : ['El nombre del receptor no es el que se envió.'];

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
