import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { OrdenesEntreModulos } from '../../../../core/contratos/mediador.contratos.js';
import type { LineaPorPreparar } from '../../../../core/contratos/produccion.contratos.js';
import '../../../../core/contratos/produccion.contratos.js';
import { tieneOpciones } from '../../../dominio/preparacion.js';
import { versionVigente } from '../../../dominio/receta.js';
import { ArmadorDePreparacion } from './armar-preparacion.js';
import type { DependenciasDePreparar } from './dependencias-de-preparar.js';

type Orden = OrdenesEntreModulos['produccion.guardar_elecciones'];

/** La orden `produccion.guardar_elecciones`: un pedido recuerda lo que el cliente eligió o quitó. */
export class GuardarElecciones {
  private readonly armador: ArmadorDePreparacion;

  constructor(private readonly dependencias: DependenciasDePreparar) {
    this.armador = new ArmadorDePreparacion(dependencias);
  }

  /** Lo que no pregunta nada se deja para la entrega, con la receta de ese día. */
  ejecutar(operador: Operador, { ventaId, fecha, lineas }: Orden['datos']): Promise<Orden['respuesta']> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const conOpciones = await this.queEligen(fecha, lineas);
      if (conOpciones.length) await this.armador.armar(operador, { ventaId, fecha, lineas: conOpciones });
      return { guardadas: conOpciones.length };
    });
  }

  private async queEligen(fecha: string, lineas: LineaPorPreparar[]): Promise<LineaPorPreparar[]> {
    const { recetas, preparaciones } = this.dependencias;
    const alVender = await recetas.recetasAlVender(lineas.map((linea) => linea.articuloId));
    const guardadas = await preparaciones.deLineas(lineas.map((linea) => linea.lineaId));
    const eligen: LineaPorPreparar[] = [];
    for (const linea of lineas) {
      const receta = alVender.find((candidata) => candidata.articuloId === linea.articuloId);
      if (!receta || guardadas.has(linea.lineaId)) continue;
      const version = versionVigente(await recetas.versiones(receta.id), fecha);
      if (version && (tieneOpciones(version) || linea.elecciones?.length)) eligen.push(linea);
    }
    return eligen;
  }
}
