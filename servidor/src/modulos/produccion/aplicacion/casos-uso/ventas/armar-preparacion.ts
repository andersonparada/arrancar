import { unoPorUno } from '../../../../core/compartido/aplicacion/concurrencia.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { LineaPorPreparar } from '../../../../core/contratos/produccion.contratos.js';
import { aCantidad } from '../../../dominio/decimales.js';
import { PreparacionSinIngredientes } from '../../../dominio/errores-de-eleccion.js';
import { RecetaNoEsAlVender, RecetaSinVersionEnLaFecha } from '../../../dominio/errores.js';
import { ingredientesPara, type RenglonDePreparacion } from '../../../dominio/preparacion.js';
import { articuloDe, versionVigente, type Receta, type Version } from '../../../dominio/receta.js';
import type { DependenciasDePreparar } from './dependencias-de-preparar.js';

interface LineaConReceta {
  linea: LineaPorPreparar;
  receta: Receta;
  fecha: string;
}

/** Arma y guarda lo que lleva una línea, según la receta que rige en la fecha y lo elegido. */
export class ArmadorDePreparacion {
  constructor(private readonly dependencias: DependenciasDePreparar) {}

  /**
   * Las cantidades quedan en la unidad base de cada artículo.
   * @throws RecetaNoEsAlVender, RecetaSinVersionEnLaFecha, EleccionIncompleta, EleccionNoPermitida,
   * PreparacionSinIngredientes.
   */
  async armar(
    operador: Operador,
    { ventaId, fecha, lineas }: { ventaId: string; fecha: string; lineas: LineaPorPreparar[] },
  ): Promise<void> {
    const recetas = await this.dependencias.recetas.recetasAlVender(lineas.map((linea) => linea.articuloId));
    await unoPorUno(lineas, async (linea) => {
      const receta = recetas.find((candidata) => candidata.articuloId === linea.articuloId);
      if (!receta) throw new RecetaNoEsAlVender(linea.nombre);
      const { version, renglones } = await this.ingredientes(operador, { linea, receta, fecha });
      const datos = { ventaId, lineaDeVentaId: linea.lineaId, versionId: version.id, cantidad: linea.cantidad };
      await this.dependencias.preparaciones.agregar({ ...datos, renglones }, operador.empresaId);
    });
  }

  private async ingredientes(operador: Operador, { linea, receta, fecha }: LineaConReceta) {
    const version = versionVigente(await this.dependencias.recetas.versiones(receta.id), fecha);
    if (!version) throw new RecetaSinVersionEnLaFecha(linea.nombre, fecha);
    const rendimiento = await this.rendimiento(operador, articuloDe(receta), version);
    const { nombre: producto, cantidad: vendida, elecciones } = linea;
    const escritos = ingredientesPara(version, { producto, vendida, rendimiento, elecciones });
    const renglones = await this.enUnidadBase(operador, escritos);
    if (renglones.every((renglon) => renglon.quitado)) throw new PreparacionSinIngredientes(linea.nombre);
    return { version, renglones };
  }

  /** Lo que rinde la receta, en la unidad en que se vende el producto. */
  async rendimiento(operador: Operador, articuloId: string, { rendimiento, unidadId }: Version): Promise<string> {
    const producto = [{ articuloId, cantidad: rendimiento, unidadId }];
    const [medido] = await this.dependencias.inventario.medir(operador, producto, true);
    return medido!.cantidadBase;
  }

  /** Lo quitado no sale de la bodega: no importa que su artículo esté inactivo. */
  async enUnidadBase(operador: Operador, escritos: RenglonDePreparacion[]): Promise<RenglonDePreparacion[]> {
    const salen = await this.medidos(
      operador,
      escritos.filter((r) => !r.quitado),
      false,
    );
    const quitados = await this.medidos(
      operador,
      escritos.filter((r) => r.quitado),
      true,
    );
    return [...salen, ...quitados];
  }

  private async medidos(operador: Operador, escritos: RenglonDePreparacion[], aceptarInactivos: boolean) {
    if (escritos.length === 0) return [];
    const medidos = await this.dependencias.inventario.medir(
      operador,
      escritos.map(({ articuloId, cantidad, unidadId }) => ({ articuloId, cantidad, unidadId })),
      aceptarInactivos,
    );
    return escritos.flatMap((escrito, indice) => {
      const { cantidadBase, unidadBaseId } = medidos[indice]!;
      if (aCantidad(cantidadBase) === 0n) return [];
      return [{ ...escrito, cantidad: cantidadBase, unidadId: unidadBaseId }];
    });
  }
}
