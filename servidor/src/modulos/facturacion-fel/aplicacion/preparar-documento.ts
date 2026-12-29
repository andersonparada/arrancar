import { createHash } from 'node:crypto';
import type { DocumentoNeutral } from '../../core/contratos/facturacion-fel.contratos.js';
import { CatalogoPorConfirmar, faltaPorConfirmar } from '../dominio/catalogo-de-la-sat/catalogo.js';
import type { TipoDeDteEmitible } from '../dominio/catalogo-de-la-sat/tipos-de-dte.js';
import type { Conexion } from '../dominio/conexion.js';
import { DocumentoNoFacturable, problema } from '../dominio/documento/errores.js';
import { resolverFrases, type FraseDelDocumento } from '../dominio/documento/resolver-frases.js';
import { validarDocumento } from '../dominio/documento/validar-documento.js';
import { compararDte, dteEsperado } from '../dominio/xml/comparar-dte.js';
import { generarXmlDeDocumento } from '../dominio/xml/generar-xml.js';
import { leerDte } from '../dominio/xml/leer-dte.js';
import type { HistorialFiscal } from './puertos/historial-fiscal.js';
import type { LectorDeXml } from './puertos/lector-de-xml.js';
import type { RepositorioDeResoluciones } from './puertos/repositorio-de-resoluciones.js';

export interface DocumentoPreparado {
  xml: string;
  frases: FraseDelDocumento[];
  huella: string;
}

export interface DependenciasDePreparacion {
  historial: HistorialFiscal;
  resoluciones: RepositorioDeResoluciones;
  lector: LectorDeXml;
}

interface PorPreparar {
  documento: DocumentoNeutral;
  conexion: Pick<Conexion, 'uso' | 'esDePractica'>;
  topeDeConsumidorFinalCentavos: number;
  notaAConsumidorFinal?: boolean | undefined;
}

interface PorReleer {
  documento: DocumentoNeutral;
  frases: readonly FraseDelDocumento[];
}

export const huellaDe = (documento: unknown) => createHash('sha256').update(JSON.stringify(documento)).digest('hex');

/** Lo que va antes de encolar: validar, resolver las frases, armar el XML y releerlo. */
export class PreparadorDeDocumento {
  constructor(private readonly dependencias: DependenciasDePreparacion) {}

  /** @throws DocumentoNoFacturable o CatalogoPorConfirmar. Corre dentro de la unidad de trabajo del dueño. */
  async preparar(pedido: PorPreparar): Promise<DocumentoPreparado> {
    const { documento, conexion, topeDeConsumidorFinalCentavos, notaAConsumidorFinal } = pedido;
    validarDocumento(documento, { topeDeConsumidorFinalCentavos, notaAConsumidorFinal });
    const frases = await this.frasesDe(documento);
    if (conexion.uso === 'operacion' && !conexion.esDePractica) exigirCatalogoConfirmado(documento, frases);
    const xml = generarXmlDeDocumento(documento, frases);
    this.releer({ documento, frases }, xml);
    return { xml, frases, huella: huellaDe(documento) };
  }

  private async frasesDe(documento: DocumentoNeutral): Promise<FraseDelDocumento[]> {
    const { historial, resoluciones } = this.dependencias;
    const fiscal = await historial.delDia(documento.emitidoEn.slice(0, 10));
    if (fiscal?.regimenIva !== documento.emisor.regimenIva) {
      const mensaje = 'El régimen de IVA de la factura no es el que la empresa tiene ese mes en sus datos fiscales.';
      throw new DocumentoNoFacturable([problema('regimen_no_coincide', 'emisor.regimenIva', mensaje)]);
    }
    return resolverFrases(documento, { ...fiscal, resoluciones: await resoluciones.listar() });
  }

  /** Si lo escrito no dice lo mismo que el documento, es un error de programación: no se envía. */
  private releer({ documento, frases }: PorReleer, xml: string): void {
    const leido = leerDte(this.dependencias.lector.leer(Buffer.from(xml)));
    const diferencias = compararDte(dteEsperado(documento, frases), leido);
    if (diferencias.length > 0) throw new Error(`El XML armado no coincide en: ${diferencias.join(', ')}`);
  }
}

function exigirCatalogoConfirmado(documento: DocumentoNeutral, frases: FraseDelDocumento[]): void {
  const tipos = [documento.tipoDte as TipoDeDteEmitible];
  const faltan = faltaPorConfirmar({ tipos, frases, dia: documento.emitidoEn.slice(0, 10) });
  if (faltan.length > 0) throw new CatalogoPorConfirmar(faltan);
}
