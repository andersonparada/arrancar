import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavosEnteros } from '../../../dominio/decimales.js';
import { planDeEntradaPorFacturar } from '../../../dominio/entrada-por-facturar.js';
import { EntradaConPrecio, FaltaElPrecio } from '../../../dominio/errores-de-por-facturar.js';
import { exigirLotesComoSeAnotaron } from '../../../dominio/renglones-anotados.js';
import { PreciosSinPermiso } from './errores.js';
import type { RenglonDePlan } from '../../../dominio/plan-de-documento.js';
import type { VistaDelKardex } from '../../dto/documento.dto.js';
import type { EntradaPorFacturarDto, PrecioSolicitado, SolicitudDePrecio } from '../../dto/entrada-por-facturar.dto.js';
import { exigirVigenteYAbierto } from '../movimientos/exigir-vigente-y-abierto.js';
import type { RenglonSinPrecio } from '../../puertos/entradas-por-facturar.js';
import type { DocumentoGuardado } from '../../puertos/repositorio-de-documentos.js';
import { entradaSegunLaVista, tomarEntrada } from './apoyo.js';
import { cargarALaBodega } from './cargar-a-la-bodega.js';
import type { DependenciasDeEntradasPorFacturar } from './dependencias.js';
import { EstimadorDeRenglones, type LineaPorEstimar } from './estimador-de-renglones.js';

const renglonDe = (anotado: RenglonSinPrecio): RenglonDePlan => ({
  articuloId: anotado.articuloId,
  loteId: anotado.loteId,
  cantidad: anotado.cantidad,
  cantidadEscrita: anotado.cantidadEscrita,
  unidadEscritaId: anotado.unidadEscritaId,
  costoTotal: 0n,
  ...(anotado.lineaDeOrigenId ? { lineaDeOrigenId: anotado.lineaDeOrigenId } : {}),
});

/** El precio que ya se había escrito al anotar la línea, si lo tenía. */
function precioAnotado({ montoEscrito, precioConIva, combustibleId, galones, exento }: RenglonSinPrecio) {
  if (montoEscrito === null) return null;
  const combustible = combustibleId && galones ? { combustibleId, galones } : null;
  return { monto: deCentavosEnteros(montoEscrito), precioConIva, combustible, exento };
}

function lineasPorEstimar(anotados: readonly RenglonSinPrecio[], { precios }: SolicitudDePrecio): LineaPorEstimar[] {
  return anotados.map((anotado) => {
    const nuevo: PrecioSolicitado | undefined = precios.find((p) => p.orden === anotado.orden);
    const precio = nuevo ? { ...nuevo, exento: anotado.exento } : precioAnotado(anotado);
    return { renglon: renglonDe(anotado), precio };
  });
}

/** Lo completa quien ve costos: con precio en todas las líneas, la entrada llega a la bodega con su fecha. */
export class CompletarPrecioDeLaEntrada {
  private readonly estimador: EstimadorDeRenglones;

  constructor(private readonly dependencias: DependenciasDeEntradasPorFacturar) {
    this.estimador = new EstimadorDeRenglones(dependencias);
  }

  /**
   * @throws PreciosSinPermiso, EntradaConPrecio, FaltaElPrecio, DocumentoYaAnulado, MesCerrado, RecursoNoEncontrado.
   */
  async ejecutar(
    operador: Operador,
    pedido: { documentoId: string; solicitud: SolicitudDePrecio },
    vista: VistaDelKardex,
  ): Promise<EntradaPorFacturarDto> {
    if (!vista.verCostos) throw new PreciosSinPermiso();
    const { unidadDeTrabajo, consultasPorFacturar } = this.dependencias;
    const dto = await unidadDeTrabajo.ejecutar(operador, async () => {
      const documento = await tomarEntrada(this.dependencias, pedido.documentoId);
      await exigirVigenteYAbierto(this.dependencias, operador, documento);
      await this.cargar(operador, documento, pedido.solicitud);
      return consultasPorFacturar.obtener(documento.id);
    });
    return entradaSegunLaVista(dto, vista);
  }

  private async cargar(operador: Operador, documento: DocumentoGuardado, solicitud: SolicitudDePrecio) {
    const { entradas, almacen } = this.dependencias;
    const anotados = await entradas.renglonesSinPrecio(documento.id);
    if ((await almacen.movimientosDelDocumento(documento.id)).length > 0) throw new EntradaConPrecio();
    const porEstimar = lineasPorEstimar(anotados, solicitud);
    const proveedorId = documento.proveedorId!;
    const { lineas } = await this.estimador.estimar(operador, {
      fecha: documento.fecha,
      proveedorId,
      lineas: porEstimar,
    });
    const faltan = anotados.filter((_, i) => !lineas[i]!.estimacion).map((a) => a.orden);
    if (faltan.length > 0) throw new FaltaElPrecio(`Falta el precio del renglón ${faltan.join(', ')}.`);
    const articulos = await this.articulosDe(anotados);
    const plan = planDeEntradaPorFacturar({
      fecha: documento.fecha,
      bodegaId: documento.bodegaId!,
      proveedorId,
      recibidoPor: documento.entregadoA,
      observaciones: documento.observaciones,
      renglones: lineas.map((linea) => linea.renglon),
    });
    await cargarALaBodega(this.dependencias, operador, { plan, articulos, lineas, documento });
  }

  private async articulosDe(anotados: readonly RenglonSinPrecio[]) {
    const articulos = await this.dependencias.catalogos.articulos([...new Set(anotados.map((a) => a.articuloId))]);
    const porId = new Map(articulos.map((a) => [a.id, a]));
    exigirLotesComoSeAnotaron(anotados, porId);
    return porId;
  }
}
