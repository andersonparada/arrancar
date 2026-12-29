import type { DocumentoNeutral, LineaDeDocumento } from '../../../core/contratos/facturacion-fel.contratos.js';
import {
  CATALOGO_DE_FRASES,
  claveDeFrase,
  ESCENARIO_DE_EXPORTACION,
  type Frase,
} from '../catalogo-de-la-sat/frases.js';
import { CATALOGO_DE_TIPOS, type TipoDeDte, type TipoDeDteEmitible } from '../catalogo-de-la-sat/tipos-de-dte.js';
import { resolucionVigente, type ResolucionFiscal } from '../resolucion-fiscal.js';
import { DocumentoNoFacturable, problema } from './errores.js';

/** Lo que dice el historial fiscal del mes de emisión; lo lee Factura electrónica, no el módulo emisor. */
export interface SituacionFiscal {
  regimenIva: string;
  regimenIsr: 'utilidades' | 'opcional_simplificado' | 'exento' | null;
  esAgenteDeRetencionIva: boolean;
  resoluciones: readonly ResolucionFiscal[];
}

export interface FraseDelDocumento extends Frase {
  resolucion?: { numero: string; fecha: string };
}

interface Caso {
  documento: DocumentoNeutral;
  fiscal: SituacionFiscal;
}

const conResolucion = (tipo: number, escenario: number, r: ResolucionFiscal | null): FraseDelDocumento =>
  r ? { tipo, escenario, resolucion: { numero: r.numero, fecha: r.fecha } } : { tipo, escenario };

function frasesDeIsr({ documento, fiscal }: Caso): FraseDelDocumento[] {
  const vigente = (clase: ResolucionFiscal['clase']) =>
    resolucionVigente(fiscal.resoluciones, { clase, dia: documento.emitidoEn.slice(0, 10) });
  if (fiscal.regimenIsr === 'utilidades') return [{ tipo: 1, escenario: 1 }];
  if (fiscal.regimenIsr === 'exento') return [conResolucion(1, 4, vigente('exencion_de_isr'))];
  if (fiscal.regimenIsr !== 'opcional_simplificado') return [];
  const resolucion = vigente('pago_directo_isr');
  return [conResolucion(1, resolucion ? 3 : 2, resolucion)];
}

function fraseDeExencion(linea: LineaDeDocumento, indice: number): FraseDelDocumento {
  const escenario = linea.escenarioDeExencion;
  const campo = `lineas.${indice}.escenarioDeExencion`;
  if (escenario === null) {
    const mensaje = `Falta la base legal de la exención de «${linea.descripcion}»: elíjala en el producto.`;
    throw new DocumentoNoFacturable([problema('falta_la_base_legal_de_la_exencion', campo, mensaje)]);
  }
  if (escenario === ESCENARIO_DE_EXPORTACION) {
    const mensaje = `«${linea.descripcion}» es una exportación y esta versión todavía no la factura.`;
    throw new DocumentoNoFacturable([problema('linea_no_facturable', campo, mensaje)]);
  }
  const frase = { tipo: 4, escenario };
  if (!CATALOGO_DE_FRASES.has(claveDeFrase(frase))) {
    const mensaje = `La base legal de la exención de «${linea.descripcion}» no existe: elíjala otra vez en el producto.`;
    throw new DocumentoNoFacturable([problema('falta_la_base_legal_de_la_exencion', campo, mensaje)]);
  }
  return frase;
}

function frasesDeExencion({ documento, fiscal }: Caso): FraseDelDocumento[] {
  if (fiscal.regimenIva !== 'general') return [];
  return documento.lineas.flatMap((linea, indice) =>
    linea.claseFiscal === 'gravada' ? [] : [fraseDeExencion(linea, indice)],
  );
}

const mesContado = (fecha: string) => Number(fecha.slice(0, 4)) * 12 + Number(fecha.slice(5, 7));

/** Tardía desde el tercer mes calendario siguiente al de la factura. Solo la nota de crédito (la de débito, por confirmar). */
function frasesDeNota({ documento }: Caso): FraseDelDocumento[] {
  const origen = documento.notaSobre;
  if (documento.tipoDte !== 'NCRE' || !origen) return [];
  const meses = mesContado(documento.emitidoEn) - mesContado(origen.fechaDeEmision);
  return meses >= 3 ? [{ tipo: 9, escenario: 22 }] : [];
}

const REGLAS: Readonly<Record<TipoDeDte['frases'][number], (caso: Caso) => FraseDelDocumento[]>> = {
  isr: frasesDeIsr,
  agente_de_iva: ({ fiscal }) => (fiscal.esAgenteDeRetencionIva ? [{ tipo: 2, escenario: 1 }] : []),
  sin_credito_fiscal: () => [{ tipo: 3, escenario: 1 }],
  exencion: frasesDeExencion,
  nota_tardia: frasesDeNota,
};

/** Las frases del documento, sin repetidas y en orden fijo. El cajero nunca las elige. */
export function resolverFrases(documento: DocumentoNeutral, fiscal: SituacionFiscal): FraseDelDocumento[] {
  const { frases } = CATALOGO_DE_TIPOS[documento.tipoDte as TipoDeDteEmitible][0]!;
  const todas = frases.flatMap((regla) => REGLAS[regla]({ documento, fiscal }));
  const unicas = new Map(todas.map((frase) => [`${frase.tipo}-${frase.escenario}`, frase]));
  return [...unicas.values()].sort((a, b) => a.tipo - b.tipo || a.escenario - b.escenario);
}
