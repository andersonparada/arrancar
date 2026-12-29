import { unoPorUno } from '../../../../core/compartido/aplicacion/concurrencia.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { LineaPorPreparar } from '../../../../core/contratos/produccion.contratos.js';
import { aCantidad } from '../../../dominio/decimales.js';
import { RecetaNoEsAlVender, RecetaSinVersionEnLaFecha } from '../../../dominio/errores.js';
import { ingredientesPara, type RenglonDePreparacion } from '../../../dominio/preparacion.js';
import { versionVigente, type Receta, type Version } from '../../../dominio/receta.js';
import type { DependenciasDePreparar } from './dependencias-de-preparar.js';

interface LineaConReceta {
  linea: LineaPorPreparar;
  receta: Receta;
  fecha: string;
}

/** Arma y guarda lo que lleva una línea, según la receta que rige en la fecha. */
export class ArmadorDePreparacion {
  constructor(private readonly dependencias: DependenciasDePreparar) {}

  /** @returns los ingredientes guardados de cada línea, con las cantidades en la unidad base. */
  async armar(
    operador: Operador,
    { ventaId, fecha, lineas }: { ventaId: string; fecha: string; lineas: LineaPorPreparar[] },
  ): Promise<Map<string, RenglonDePreparacion[]>> {
    const recetas = await this.dependencias.recetas.recetasAlVender(lineas.map((linea) => linea.articuloId));
    const armadas = await unoPorUno(lineas, async (linea) => {
      const receta = recetas.find((candidata) => candidata.articuloId === linea.articuloId);
      if (!receta) throw new RecetaNoEsAlVender(linea.nombre);
      const { version, renglones } = await this.ingredientes(operador, { linea, receta, fecha });
      const datos = { ventaId, lineaDeVentaId: linea.lineaId, versionId: version.id, cantidad: linea.cantidad };
      await this.dependencias.preparaciones.agregar({ ...datos, renglones }, operador.empresaId);
      return [linea.lineaId, renglones] as const;
    });
    return new Map(armadas);
  }

  private async ingredientes(operador: Operador, { linea, receta, fecha }: LineaConReceta) {
    const version = versionVigente(await this.dependencias.recetas.versiones(receta.id), fecha);
    if (!version) throw new RecetaSinVersionEnLaFecha(linea.nombre, fecha);
    const rendimiento = await this.rendimiento(operador, receta.articuloId, version);
    const escritos = ingredientesPara(version, linea.cantidad, rendimiento);
    return { version, renglones: await this.enUnidadBase(operador, escritos) };
  }

  /** Lo que rinde la receta, en la unidad en que se vende el producto. */
  private async rendimiento(operador: Operador, articuloId: string, { rendimiento, unidadId }: Version) {
    const producto = [{ articuloId, cantidad: rendimiento, unidadId }];
    const [medido] = await this.dependencias.inventario.medir(operador, producto, true);
    return medido!.cantidadBase;
  }

  private async enUnidadBase(operador: Operador, escritos: RenglonDePreparacion[]): Promise<RenglonDePreparacion[]> {
    if (escritos.length === 0) return [];
    const medidos = await this.dependencias.inventario.medir(
      operador,
      escritos.map(({ articuloId, cantidad, unidadId }) => ({ articuloId, cantidad, unidadId })),
    );
    return escritos.flatMap((escrito, indice) => {
      const { cantidadBase, unidadBaseId } = medidos[indice]!;
      if (aCantidad(cantidadBase) === 0n) return [];
      return [{ ...escrito, cantidad: cantidadBase, unidadId: unidadBaseId }];
    });
  }
}
