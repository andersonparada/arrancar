import type { DocumentoNeutral } from '../../../core/contratos/facturacion-fel.contratos.js';
import { AFILIACION_DE_IVA } from '../catalogo-de-la-sat/nucleo.js';
import { calcularDocumento, type DocumentoCalculado, type LineaCalculada } from '../documento/calculo.js';
import type { FraseDelDocumento } from '../documento/resolver-frases.js';
import { armarComplementos } from './armar-complementos.js';
import { nodo, type NodoXml } from './nodo.js';

const AFILIACION_DEL_REGIMEN: Readonly<Record<string, string>> = {
  general: AFILIACION_DE_IVA.general,
  pequeno_contribuyente: AFILIACION_DE_IVA.pequeno_contribuyente,
  pequeno_contribuyente_electronico: AFILIACION_DE_IVA.pequeno_contribuyente,
  contribuyente_agropecuario: AFILIACION_DE_IVA.agropecuario,
  primario_pecuario: AFILIACION_DE_IVA.agropecuario,
};

const textos = (valores: Record<string, string>): NodoXml[] =>
  Object.entries(valores).map(([nombre, valor]) => nodo(`dte:${nombre}`, {}, valor));

function emisor({ emisor: datos }: DocumentoNeutral): NodoXml {
  const { direccion: d } = datos;
  const atributos = {
    AfiliacionIVA: AFILIACION_DEL_REGIMEN[datos.regimenIva],
    CodigoEstablecimiento: String(datos.codigoDeEstablecimiento),
    NITEmisor: datos.nit,
    NombreComercial: datos.nombreComercial,
    NombreEmisor: datos.razonSocial,
  };
  const direccion = textos({
    Direccion: d.direccion,
    CodigoPostal: d.codigoPostal,
    Municipio: d.municipio,
    Departamento: d.departamento,
    Pais: d.pais,
  });
  return nodo('dte:Emisor', atributos, [nodo('dte:DireccionEmisor', {}, direccion)]);
}

function receptor({ receptor: datos }: DocumentoNeutral): NodoXml {
  return nodo('dte:Receptor', {
    IDReceptor: datos.identificacion,
    NombreReceptor: datos.nombre,
    TipoEspecial: datos.clase === 'cui' ? 'CUI' : undefined,
  });
}

function frases(lista: readonly FraseDelDocumento[]): NodoXml[] {
  const hijos = lista.map(({ tipo, escenario, resolucion }) =>
    nodo('dte:Frase', {
      TipoFrase: String(tipo),
      CodigoEscenario: String(escenario),
      NumeroResolucion: resolucion?.numero,
      FechaResolucion: resolucion?.fecha,
    }),
  );
  return hijos.length > 0 ? [nodo('dte:Frases', {}, hijos)] : [];
}

function impuestos({ impuesto }: LineaCalculada): NodoXml[] {
  if (!impuesto) return [];
  const datos = textos({
    NombreCorto: 'IVA',
    CodigoUnidadGravable: String(impuesto.codigoDeUnidad),
    MontoGravable: impuesto.montoGravable,
    MontoImpuesto: impuesto.montoImpuesto,
  });
  return [nodo('dte:Impuestos', {}, [nodo('dte:Impuesto', {}, datos)])];
}

function item(documento: DocumentoNeutral, calculada: LineaCalculada, indice: number): NodoXml {
  const linea = documento.lineas[indice]!;
  const atributos = { BienOServicio: linea.clase === 'bien' ? 'B' : 'S', NumeroLinea: String(indice + 1) };
  const antes = textos({
    Cantidad: calculada.cantidad,
    UnidadMedida: linea.unidad,
    Descripcion: linea.descripcion,
    PrecioUnitario: calculada.precioUnitario,
    Precio: calculada.precio,
    Descuento: calculada.descuento,
  });
  return nodo('dte:Item', atributos, [...antes, ...impuestos(calculada), ...textos({ Total: calculada.total })]);
}

function totales({ totalDeIva, granTotal }: DocumentoCalculado): NodoXml {
  const impuesto =
    totalDeIva === null
      ? []
      : [
          nodo('dte:TotalImpuestos', {}, [
            nodo('dte:TotalImpuesto', { NombreCorto: 'IVA', TotalMontoImpuesto: totalDeIva }),
          ]),
        ];
  return nodo('dte:Totales', {}, [...impuesto, ...textos({ GranTotal: granTotal })]);
}

/** El árbol del DTE, sin firma: la pone el certificador. El documento ya viene validado. */
export function armarDocumento(documento: DocumentoNeutral, lasFrases: readonly FraseDelDocumento[]): NodoXml {
  const calculado = calcularDocumento(documento);
  const generales = { CodigoMoneda: 'GTQ', FechaHoraEmision: documento.emitidoEn, Tipo: documento.tipoDte };
  const emision = nodo('dte:DatosEmision', { ID: 'DatosEmision' }, [
    nodo('dte:DatosGenerales', generales),
    emisor(documento),
    receptor(documento),
    ...frases(lasFrases),
    nodo(
      'dte:Items',
      {},
      calculado.lineas.map((linea, indice) => item(documento, linea, indice)),
    ),
    totales(calculado),
    ...armarComplementos(documento),
  ]);
  const dte = nodo('dte:DTE', { ID: 'DatosCertificados' }, [emision]);
  return nodo('dte:GTDocumento', { Version: '0.1' }, [nodo('dte:SAT', { ClaseDocumento: 'dte' }, [dte])]);
}
