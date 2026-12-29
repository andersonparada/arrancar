import { comprobarEstructura } from './comprobar-estructura.js';
import { XmlDeDteNoValido } from './errores.js';
import { DOCUMENTO } from './estructura.js';
import type { NodoXml } from './nodo.js';

export interface LineaLeida {
  descripcion: string;
  cantidad: string;
  precioUnitario: string;
  descuento: string;
  total: string;
  montoGravable: string;
  iva: string;
}

export interface AbonoLeido {
  numero: string;
  venceEl: string;
  monto: string;
}

export interface CertificacionLeida {
  autorizacion: string;
  serie: string;
  numero: string;
  nitDelCertificador: string;
  nombreDelCertificador: string;
  certificadoEn: string;
}

/** Lo que se compara de un DTE. */
export interface DteLeido {
  nitDelEmisor: string;
  establecimiento: string;
  tipo: string;
  emitidoEn: string;
  moneda: string;
  idDelReceptor: string;
  nombreDelReceptor: string;
  /** Cada una como `tipo-escenario`, ordenadas. */
  frases: string[];
  abonos: AbonoLeido[];
  lineas: LineaLeida[];
  totalDeIva: string;
  granTotal: string;
  autorizacionDeOrigen: string;
  certificacion: CertificacionLeida | null;
}

const hijosDe = (nodo: NodoXml | undefined, nombre: string) =>
  nodo?.hijos.filter((hijo) => hijo.nombre === nombre) ?? [];

/** El primer elemento de la ruta de nombres, o `undefined`. */
const bajar = (nodo: NodoXml | undefined, ...ruta: string[]) =>
  ruta.reduce<NodoXml | undefined>((actual, nombre) => hijosDe(actual, `dte:${nombre}`)[0], nodo);

const textoDe = (nodo: NodoXml | undefined, nombre: string) => bajar(nodo, nombre)?.texto ?? '';

function linea(item: NodoXml): LineaLeida {
  const impuesto = bajar(item, 'Impuestos', 'Impuesto');
  return {
    descripcion: textoDe(item, 'Descripcion'),
    cantidad: textoDe(item, 'Cantidad'),
    precioUnitario: textoDe(item, 'PrecioUnitario'),
    descuento: textoDe(item, 'Descuento'),
    total: textoDe(item, 'Total'),
    montoGravable: textoDe(impuesto, 'MontoGravable') || '0',
    iva: textoDe(impuesto, 'MontoImpuesto') || '0',
  };
}

function certificacion(dte: NodoXml | undefined): CertificacionLeida | null {
  const nodo = bajar(dte, 'Certificacion');
  if (!nodo) return null;
  const numero = bajar(nodo, 'NumeroAutorizacion')!;
  return {
    autorizacion: numero.texto ?? '',
    serie: numero.atributos.Serie!,
    numero: numero.atributos.Numero!,
    nitDelCertificador: textoDe(nodo, 'NITCertificador'),
    nombreDelCertificador: textoDe(nodo, 'NombreCertificador'),
    certificadoEn: textoDe(nodo, 'FechaHoraCertificacion'),
  };
}

const complementosDe = (emision: NodoXml) => hijosDe(bajar(emision, 'Complementos'), 'dte:Complemento');

const frasesDe = (emision: NodoXml): string[] =>
  hijosDe(bajar(emision, 'Frases'), 'dte:Frase')
    .map(({ atributos }) => `${atributos.TipoFrase}-${atributos.CodigoEscenario}`)
    .sort();

function abonosDe(emision: NodoXml): AbonoLeido[] {
  const facturas = complementosDe(emision).flatMap((c) => hijosDe(c, 'cfc:AbonosFacturaCambiaria'));
  const dato = (abono: NodoXml, nombre: string) => hijosDe(abono, `cfc:${nombre}`)[0]?.texto ?? '';
  return facturas
    .flatMap((factura) => hijosDe(factura, 'cfc:Abono'))
    .map((abono) => ({
      numero: dato(abono, 'NumeroAbono'),
      venceEl: dato(abono, 'FechaVencimiento'),
      monto: dato(abono, 'MontoAbono'),
    }));
}

function origenDe(emision: NodoXml): string {
  const complementos = complementosDe(emision);
  const referencias = complementos.flatMap((c) => hijosDe(c, 'cno:ReferenciasNota'));
  if (referencias.length > 1) {
    throw new XmlDeDteNoValido('El XML trae más de una referencia al documento que corrige.');
  }
  return referencias[0]?.atributos.NumeroAutorizacionDocumentoOrigen ?? '';
}

type Cabecera = Pick<
  DteLeido,
  'nitDelEmisor' | 'establecimiento' | 'tipo' | 'emitidoEn' | 'moneda' | 'idDelReceptor' | 'nombreDelReceptor'
>;

function cabeceraDe(emision: NodoXml): Cabecera {
  const generales = bajar(emision, 'DatosGenerales')!.atributos;
  const emisor = bajar(emision, 'Emisor')!.atributos;
  const receptor = bajar(emision, 'Receptor')!.atributos;
  return {
    nitDelEmisor: emisor.NITEmisor!,
    establecimiento: emisor.CodigoEstablecimiento!,
    tipo: generales.Tipo!,
    emitidoEn: generales.FechaHoraEmision!,
    moneda: generales.CodigoMoneda!,
    idDelReceptor: receptor.IDReceptor!,
    nombreDelReceptor: receptor.NombreReceptor!,
  };
}

/**
 * Lo que dice un XML de DTE, ya comprobado contra la tabla de estructura.
 * @throws XmlDeDteNoValido
 */
export function leerDte(raiz: NodoXml): DteLeido {
  comprobarEstructura(raiz, DOCUMENTO);
  const dte = bajar(raiz, 'SAT', 'DTE');
  const emision = bajar(dte, 'DatosEmision')!;
  const totales = bajar(emision, 'Totales');
  return {
    ...cabeceraDe(emision),
    frases: frasesDe(emision),
    abonos: abonosDe(emision),
    lineas: hijosDe(bajar(emision, 'Items'), 'dte:Item').map(linea),
    totalDeIva: bajar(totales, 'TotalImpuestos', 'TotalImpuesto')?.atributos.TotalMontoImpuesto ?? '0',
    granTotal: textoDe(totales, 'GranTotal'),
    autorizacionDeOrigen: origenDe(emision),
    certificacion: certificacion(dte),
  };
}
