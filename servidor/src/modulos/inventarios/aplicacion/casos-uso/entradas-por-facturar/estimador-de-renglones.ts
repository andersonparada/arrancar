import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DatosParaEstimarUnaCompra } from '../../../../core/contratos/libro-de-compras-estimacion.contratos.js';
import { valorDe } from '../../../dominio/costeo/escalas.js';
import { aCentavosEnteros } from '../../../dominio/decimales.js';
import { DocumentoInvalido } from '../../../dominio/errores-de-kardex.js';
import {
  avisoDeRegimen,
  costoDelPrecioEscrito,
  costoPropuesto,
  type CostoEstimado,
  type SituacionFiscal,
} from '../../../dominio/estimacion-de-costo.js';
import type { RenglonDePlan } from '../../../dominio/plan-de-documento.js';
import type { PrecioSolicitado } from '../../dto/entrada-por-facturar.dto.js';
import type { EstimacionDeRenglon, PrecioAnterior } from '../../puertos/entradas-por-facturar.js';
import type { DependenciasDeEntradasPorFacturar } from './dependencias.js';

export interface LineaPorEstimar {
  renglon: RenglonDePlan;
  precio: PrecioSolicitado | null;
}

/** La línea con su costo en el renglón; sin estimación si no hay ningún precio. */
export interface LineaEstimada extends LineaPorEstimar {
  estimacion: EstimacionDeRenglon | null;
}

export interface PedidoDeEstimacion {
  fecha: string;
  proveedorId: string;
  lineas: readonly LineaPorEstimar[];
}

export interface Estimacion {
  lineas: LineaEstimada[];
  aviso: string | null;
}

interface Contexto {
  fiscal: SituacionFiscal;
  /** El IDP de cada línea con combustible, en el orden de las líneas. */
  combustibles: DatosParaEstimarUnaCompra['combustibles'];
  anteriores: ReadonlyMap<string, PrecioAnterior>;
}

/** Lo dice el combustible o, si lo pactó una orden, la línea. */
const exencionDe = (precio: PrecioSolicitado, combustible: { ivaExento?: boolean } | null): boolean =>
  combustible?.ivaExento ?? precio.exento ?? false;

function delEscrito(precio: PrecioSolicitado, contexto: Contexto) {
  const monto = aCentavosEnteros(precio.monto);
  if (monto <= 0n) throw new DocumentoInvalido('El precio debe ser mayor que cero.');
  const combustible = precio.combustible ? contexto.combustibles.shift()! : null;
  const idp = BigInt(combustible?.idpCentavos ?? 0);
  if (idp >= monto) throw new DocumentoInvalido('El IDP de los galones es mayor que el precio: revise los dos.');
  const ivaExento = exencionDe(precio, combustible);
  const escrito = { monto, precioConIva: precio.precioConIva, idp, ivaExento };
  return { estimado: costoDelPrecioEscrito(escrito, contexto.fiscal), montoEscrito: monto };
}

function delKardex({ renglon }: LineaPorEstimar, contexto: Contexto) {
  const anterior = contexto.anteriores.get(renglon.articuloId);
  const neto = anterior ? valorDe(anterior.costoUnitario, renglon.cantidad) : 0n;
  // Nunca costo cero: sin un precio que sirva, la línea queda sin precio.
  return neto > 0n
    ? { estimado: costoPropuesto(neto, contexto.fiscal), montoEscrito: null, origen: anterior!.origen }
    : null;
}

function estimacionDe(
  { estimado, montoEscrito }: { estimado: CostoEstimado; montoEscrito: bigint | null },
  linea: LineaPorEstimar & { origen: EstimacionDeRenglon['origenDelCosto'] },
  fiscal: SituacionFiscal,
): EstimacionDeRenglon {
  return {
    origenDelCosto: linea.origen,
    montoEscrito,
    precioConIva: linea.precio?.precioConIva ?? false,
    tratamientoDeIva: estimado.tratamiento,
    regimenDelProveedor: fiscal.regimenDelProveedor,
    regimenDeLaEmpresa: fiscal.regimenDeLaEmpresa,
    ivaEstimado: estimado.ivaEstimado,
  };
}

function estimarLinea(linea: LineaPorEstimar, contexto: Contexto): LineaEstimada {
  const hallado = linea.precio
    ? { ...delEscrito(linea.precio, contexto), origen: linea.precio.origen ?? ('escrito' as const) }
    : delKardex(linea, contexto);
  if (!hallado) return { ...linea, estimacion: null };
  return {
    ...linea,
    renglon: { ...linea.renglon, costoTotal: hallado.estimado.costo },
    estimacion: estimacionDe(hallado, { ...linea, origen: hallado.origen }, contexto.fiscal),
  };
}

/** Estima el costo de cada línea: el precio escrito según el régimen, o el que ya dice el kardex (§3). */
export class EstimadorDeRenglones {
  constructor(private readonly dependencias: DependenciasDeEntradasPorFacturar) {}

  async estimar(operador: Operador, pedido: PedidoDeEstimacion): Promise<Estimacion> {
    const contexto = await this.contexto(operador, pedido);
    const lineas = pedido.lineas.map((linea) => estimarLinea(linea, contexto));
    return { lineas, aviso: avisoDeRegimen(contexto.fiscal) };
  }

  private async contexto(operador: Operador, { fecha, proveedorId, lineas }: PedidoDeEstimacion): Promise<Contexto> {
    const combustibles = lineas.flatMap((l) => (l.precio?.combustible ? [l.precio.combustible] : []));
    const datos = await this.dependencias.estimacion.consultar(operador, { fecha, proveedorId, combustibles });
    const sinPrecio = lineas.filter((l) => !l.precio).map((l) => l.renglon.articuloId);
    return {
      fiscal: { ...datos, tasaDeIva: BigInt(datos.tasaDeIva) },
      combustibles: [...datos.combustibles],
      anteriores: await this.dependencias.precios.de([...new Set(sinPrecio)], proveedorId),
    };
  }
}
