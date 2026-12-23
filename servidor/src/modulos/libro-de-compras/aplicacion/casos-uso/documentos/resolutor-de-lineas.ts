import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { LineaEscrita } from '../../../dominio/calculo-de-linea.js';
import type { CombustibleDeLineaGuardada } from '../../../dominio/documento-de-compra.js';
import {
  CatalogoInactivo,
  InventarioNoEsBien,
  LineaConDosDestinosDelCosto,
  LineaDeDocumentoInvalida,
} from '../../../dominio/errores-de-documento.js';
import { marcaQueProponeLaFactura, type MarcaDeLineaDeFactura } from '../../../dominio/marca-de-la-nota.js';
import type { DatosDeLineaParaRetencion } from '../../../dominio/retencion-propuesta.js';
import type { SolicitudDeLinea } from '../../dto/solicitud-de-documento.js';
import type {
  CatalogosParaDocumentos,
  CombustibleConTasa,
  ConceptoParaLinea,
} from '../../puertos/puertos-de-documentos.js';
import { idpEscritoDe, resolverCombustible } from './combustible-de-la-linea.js';

/** Lo que se guarda de una línea además de sus montos, que salen del cálculo. */
export interface DescripcionDeLinea {
  numero: number;
  conceptoId: string;
  descripcion: string | null;
  tipo: 'bien' | 'servicio';
  esActivoFijo: boolean;
  esInventario: boolean;
  combustible: CombustibleDeLineaGuardada | null;
  /** El exento que fija la vigencia exenta de IVA (Decreto 22-2026); `null` si el usuario manda el exento. */
  exentoDelCombustible: number | null;
}

export interface LineasResueltas {
  /** Lo que se calcula: en quetzales (si el documento es de otra moneda, ya convertido). */
  escritas: LineaEscrita[];
  /** El total de cada línea tal como lo escribió el usuario, en la moneda del documento. */
  totalesEnMoneda: number[];
  descripciones: DescripcionDeLinea[];
  /** Para la retención del exportador: si el concepto es agropecuario y el tipo de cada línea. */
  paraRetencion: DatosDeLineaParaRetencion[];
  /** Avisos de las líneas (IDP escrito que no coincide con los galones, combustible sin tasa). */
  avisos: string[];
}

interface Catalogos {
  conceptos: Map<string, ConceptoParaLinea>;
  combustibles: Map<string, CombustibleConTasa>;
}

const sinRepetidos = (ids: readonly (string | null)[]): string[] => [
  ...new Set(ids.filter((id): id is string => id !== null)),
];

/** Resuelve cada línea contra los catálogos de la empresa: concepto activo, tipo y tasa de IDP en la fecha de emisión. */
export class ResolutorDeLineas {
  constructor(private readonly catalogos: CatalogosParaDocumentos) {}

  /**
   * @throws RecursoNoEncontrado si un concepto o combustible no existe en la empresa.
   * @throws CatalogoInactivo si alguno está inactivo.
   * @throws CombustibleSinTasaVigente si el IDP se calcula y el combustible no tiene tasa en la fecha de emisión.
   * @throws LineaDeDocumentoInvalida si la línea se contradice (combustible que no es bien, galones sin combustible...).
   */
  async resolver(
    lineas: readonly SolicitudDeLinea[],
    fechaDeEmision: string,
    deLaFactura: readonly MarcaDeLineaDeFactura[] = [],
  ): Promise<LineasResueltas> {
    const catalogos = await this.cargar(lineas, fechaDeEmision);
    const entorno = { catalogos, fechaDeEmision, deLaFactura };
    const resueltas = lineas.map((linea, indice) => describir(linea, indice + 1, entorno));
    const descripciones = resueltas.map((resuelta) => resuelta.descripcion);
    const escritas = lineas.map((linea, indice) => escribir(linea, descripciones[indice]));
    return {
      escritas,
      totalesEnMoneda: escritas.map((escrita) => escrita.total),
      descripciones,
      avisos: resueltas.flatMap((resuelta) => resuelta.avisos),
      paraRetencion: descripciones.map((descripcion) => ({
        esProductoAgropecuario: catalogos.conceptos.get(descripcion.conceptoId)?.esProductoAgropecuario ?? false,
        tipo: descripcion.tipo,
      })),
    };
  }

  private async cargar(lineas: readonly SolicitudDeLinea[], fechaDeEmision: string): Promise<Catalogos> {
    const conceptos = await this.catalogos.conceptos(sinRepetidos(lineas.map((linea) => linea.conceptoId)));
    const combustibles = await this.catalogos.combustiblesConTasa(
      sinRepetidos(lineas.map((linea) => linea.combustibleId)),
      fechaDeEmision,
    );
    return {
      conceptos: new Map(conceptos.map((concepto) => [concepto.id, concepto])),
      combustibles: new Map(combustibles.map((combustible) => [combustible.combustibleId, combustible])),
    };
  }
}

function conceptoDe(linea: SolicitudDeLinea, catalogos: Catalogos): ConceptoParaLinea {
  const concepto = catalogos.conceptos.get(linea.conceptoId);
  if (!concepto) throw new RecursoNoEncontrado('El concepto de gasto');
  if (!concepto.activo) throw new CatalogoInactivo(`El concepto de gasto "${concepto.nombre}" está inactivo.`);
  return concepto;
}

class LineaNoEsBien extends LineaDeDocumentoInvalida {
  constructor(numero: number) {
    super(`La línea ${numero} es combustible o lleva IDP: debe ser un bien.`);
  }
}

/** Lo que proponen las marcas de la línea: las de la factura (nota de crédito) o las del concepto. */
function marcasPropuestas(
  linea: SolicitudDeLinea,
  concepto: ConceptoParaLinea,
  deLaFactura: readonly MarcaDeLineaDeFactura[],
): { esActivoFijo: boolean; esInventario: boolean } {
  const propuesta = marcaQueProponeLaFactura(deLaFactura, concepto.id);
  // Una línea tiene un solo destino: la marca tomada de la factura quita la de inventario que proponía el concepto.
  const tomada = (linea.esActivoFijo ?? null) === null && propuesta === true;
  return {
    esActivoFijo: linea.esActivoFijo ?? propuesta ?? concepto.esActivoFijo,
    esInventario: linea.esInventario ?? (!tomada && concepto.esInventario),
  };
}

/** El destino del costo no puede ser activo fijo e inventario a la vez, ni un servicio inventario. */
function destinoDelCosto(
  linea: SolicitudDeLinea,
  concepto: ConceptoParaLinea,
  { numero, tipo, deLaFactura }: { numero: number; tipo: string; deLaFactura: readonly MarcaDeLineaDeFactura[] },
): { esActivoFijo: boolean; esInventario: boolean } {
  const { esActivoFijo, esInventario } = marcasPropuestas(linea, concepto, deLaFactura);
  if (esActivoFijo && esInventario) throw new LineaConDosDestinosDelCosto(numero);
  if (esInventario && tipo !== 'bien') throw new InventarioNoEsBien(numero);
  return { esActivoFijo, esInventario };
}

interface EntornoDeLineas {
  catalogos: Catalogos;
  fechaDeEmision: string;
  deLaFactura: readonly MarcaDeLineaDeFactura[];
}

function describir(
  linea: SolicitudDeLinea,
  numero: number,
  { catalogos, fechaDeEmision, deLaFactura }: EntornoDeLineas,
): { descripcion: DescripcionDeLinea; avisos: string[] } {
  const concepto = conceptoDe(linea, catalogos);
  const conIdp = idpEscritoDe(linea) !== null;
  const tipo = linea.tipo ?? (conIdp ? 'bien' : concepto.tipoPorOmision);
  const destino = destinoDelCosto(linea, concepto, { numero, tipo, deLaFactura });
  const { combustible, exento, avisos } = resolverCombustible(linea, {
    combustibles: catalogos.combustibles,
    fechaDeEmision,
  });
  if ((combustible || conIdp) && tipo !== 'bien') throw new LineaNoEsBien(numero);
  const descripcion = {
    numero,
    conceptoId: concepto.id,
    descripcion: linea.descripcion,
    tipo,
    ...destino,
    combustible,
    exentoDelCombustible: exento,
  };
  return { descripcion, avisos };
}

function escribir(linea: SolicitudDeLinea, descripcion: DescripcionDeLinea | undefined): LineaEscrita {
  const combustible = descripcion?.combustible ?? null;
  return {
    total: aCentavos(linea.total),
    exento: descripcion?.exentoDelCombustible ?? aCentavos(linea.exento ?? '0'),
    otrosImpuestos: aCentavos(linea.otrosImpuestos ?? '0'),
    idp: idpEscritoDe(linea),
    combustible: combustible && {
      galones: combustible.galones,
      idpPorGalon: combustible.idpPorGalon,
      porcentajeDeEtanol: combustible.porcentajeDeEtanol,
    },
  };
}
