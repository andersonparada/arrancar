import type { DocumentoNeutral } from '../../../core/contratos/facturacion-fel.contratos.js';
import { CATALOGO_DE_TIPOS, esTipoEmitible, type TipoDeDte } from '../catalogo-de-la-sat/tipos-de-dte.js';
import { DocumentoNoFacturable, type ProblemaDeDocumento } from './errores.js';
import { entre, problemasDeLaLinea, problemasDelEmisor, problemasDelReceptor, revisar } from './validar-partes.js';

export interface LimitesDelDocumento {
  /** Desde este total, al consumidor final hay que pedirle NIT o CUI. */
  topeDeConsumidorFinalCentavos: number;
  /** La nota a consumidor final solo cabe si quien la pide lo dice (ajuste de la instalación). */
  notaAConsumidorFinal?: boolean | undefined;
}

const EMITIDO_EN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}-06:00$/;

/** Los derogados (Decreto 31-2024) no emiten nada: lo dice la tabla del Libro de ventas. */
const REGIMENES_DEL_GRUPO: Readonly<Record<TipoDeDte['emisor'], readonly string[] | null>> = {
  general: ['general'],
  pequeno_contribuyente: ['pequeno_contribuyente'],
  agropecuario: ['primario_pecuario'],
  el_de_la_factura: null,
};

function problemasDeRegimen(documento: DocumentoNeutral, forma: TipoDeDte): ProblemaDeDocumento[] {
  const admitidos = REGIMENES_DEL_GRUPO[forma.emisor];
  const cabe = admitidos?.includes(documento.emisor.regimenIva) ?? true;
  const mensaje = `Una ${documento.tipoDte} no corresponde al régimen de IVA de la empresa en ese mes.`;
  return revisar('regimen_no_coincide', [['tipoDte', cabe, mensaje]]);
}

function problemasDeConsumidorFinal(
  documento: DocumentoNeutral,
  { forma, limites }: { forma: TipoDeDte; limites: LimitesDelDocumento },
): ProblemaDeDocumento[] {
  if (documento.receptor.clase !== 'cf') return [];
  if (forma.referencia && limites.notaAConsumidorFinal) return [];
  const admite = forma.consumidorFinal === 'bajo_el_tope';
  const bajoElTope = documento.totalCentavos < limites.topeDeConsumidorFinalCentavos;
  const mensaje = admite
    ? 'Por ese monto la factura necesita el NIT o el CUI del cliente.'
    : `Una ${documento.tipoDte} no se emite a consumidor final: pida el NIT o el CUI.`;
  return revisar('consumidor_final_no_admitido', [['receptor.identificacion', admite && bajoElTope, mensaje]]);
}

function problemasDelComplemento(documento: DocumentoNeutral, forma: TipoDeDte): ProblemaDeDocumento[] {
  const { abonos, notaSobre, totalCentavos } = documento;
  const abonado = abonos.reduce((suma, abono) => suma + abono.montoCentavos, 0);
  const abonosBien = abonos.every(
    (a, i) => a.numero === i + 1 && a.montoCentavos > 0 && /^\d{4}-\d{2}-\d{2}$/.test(a.venceEl),
  );
  return revisar('documento_no_valido', [
    ['abonos', forma.abonos === abonos.length > 0, 'Los abonos van en las facturas cambiarias, y solo en ellas.'],
    ['abonos', abonosBien && abonado <= totalCentavos, 'Los abonos van numerados, con monto y sin pasar del total.'],
    ['notaSobre', forma.referencia === (notaSobre !== null), 'Las notas, y solo ellas, dicen qué factura corrigen.'],
    ['notaSobre.motivo', !notaSobre || entre(notaSobre.motivo, 200), 'Escriba el motivo (hasta 200 caracteres).'],
  ]);
}

function problemasGenerales(documento: DocumentoNeutral): ProblemaDeDocumento[] {
  const { lineas, totalCentavos, emitidoEn } = documento;
  const suma = lineas.reduce((total, linea) => total + linea.totalCentavos, 0);
  return revisar('documento_no_valido', [
    ['emitidoEn', EMITIDO_EN.test(emitidoEn), 'La fecha y hora de emisión no son válidas.'],
    ['lineas', lineas.length > 0, 'La factura no tiene líneas.'],
    ['totalCentavos', suma === totalCentavos, 'El total no es la suma de las líneas.'],
  ]);
}

/**
 * Revisa el documento antes de armar el XML.
 * @throws DocumentoNoFacturable con todos los problemas, cada uno con su campo.
 */
export function validarDocumento(documento: DocumentoNeutral, limites: LimitesDelDocumento): void {
  const { tipoDte } = documento;
  if (!esTipoEmitible(tipoDte)) {
    const mensaje = `El tipo ${tipoDte} todavía no se puede emitir desde aquí.`;
    throw new DocumentoNoFacturable([{ codigo: 'tipo_de_dte_no_admitido', campo: 'tipoDte', mensaje }]);
  }
  const forma = CATALOGO_DE_TIPOS[tipoDte][0]!;
  const problemas = [
    ...problemasGenerales(documento),
    ...problemasDeRegimen(documento, forma),
    ...problemasDelEmisor(documento.emisor),
    ...problemasDelReceptor(documento.receptor),
    ...problemasDeConsumidorFinal(documento, { forma, limites }),
    ...documento.lineas.flatMap(problemasDeLaLinea),
    ...problemasDelComplemento(documento, forma),
  ];
  if (problemas.length > 0) throw new DocumentoNoFacturable(problemas);
}
