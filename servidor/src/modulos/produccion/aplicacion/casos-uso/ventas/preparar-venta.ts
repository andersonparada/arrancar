import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { OrdenesEntreModulos } from '../../../../core/contratos/mediador.contratos.js';
import '../../../../core/contratos/produccion.contratos.js';
import type { RenglonDePreparacion } from '../../../dominio/preparacion.js';
import { ArmadorDePreparacion } from './armar-preparacion.js';
import type { DependenciasDePreparar } from './dependencias-de-preparar.js';
import { proponerParaLaVenta } from './proponer-para-la-venta.js';

type Orden = OrdenesEntreModulos['produccion.preparar_venta'];

/** La orden `produccion.preparar_venta`: qué lleva cada línea que se hace al vender y de qué lote sale. */
export class PrepararVenta {
  private readonly armador: ArmadorDePreparacion;

  constructor(private readonly dependencias: DependenciasDePreparar) {
    this.armador = new ArmadorDePreparacion(dependencias);
  }

  /**
   * @throws RecetaNoEsAlVender, RecetaSinVersionEnLaFecha, ElementoInactivo, UnidadSinConversion y las de la elección.
   */
  ejecutar(operador: Operador, datos: Orden['datos']): Promise<Orden['respuesta']> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const porLinea = await this.ingredientesDe(operador, datos);
      await this.tomarCandados(operador, datos, porLinea);
      const lineas = datos.lineas.map(({ lineaId }) => ({ lineaId, renglones: porLinea.get(lineaId) ?? [] }));
      return { lineas: await proponerParaLaVenta(this.dependencias.inventario, operador, { datos, lineas }) };
    });
  }

  /** Lo ya guardado de una línea se respeta aunque la receta haya cambiado. */
  private async ingredientesDe(
    operador: Operador,
    { ventaId, fecha, lineas }: Orden['datos'],
  ): Promise<Map<string, RenglonDePreparacion[]>> {
    const ids = lineas.map((linea) => linea.lineaId);
    const guardados = await this.dependencias.preparaciones.deLineas(ids);
    const nuevas = lineas.filter((linea) => !guardados.has(linea.lineaId));
    if (nuevas.length === 0) return guardados;
    await this.armador.armar(operador, { ventaId, fecha, lineas: nuevas });
    return this.dependencias.preparaciones.deLineas(ids);
  }

  /** Todos los artículos de la venta en una sola llamada: así dos cajas no se esperan en círculo. */
  private async tomarCandados(
    operador: Operador,
    { yaTomado }: Orden['datos'],
    porLinea: ReadonlyMap<string, RenglonDePreparacion[]>,
  ): Promise<void> {
    const deLaReceta = [...porLinea.values()].flat().map((renglon) => renglon.articuloId);
    const articuloIds = [...new Set([...deLaReceta, ...yaTomado.map((toma) => toma.articuloId)])];
    await this.dependencias.inventario.tomarCandados(operador, { articuloIds });
  }
}
