import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { OrdenesEntreModulos } from '../../../../core/contratos/mediador.contratos.js';
import '../../../../core/contratos/produccion.contratos.js';
import { aCantidad, deCantidad } from '../../../dominio/decimales.js';
import { EleccionNoPermitida } from '../../../dominio/errores-de-eleccion.js';
import { cantidadDePorciones, type Preparacion, type RenglonDePreparacion } from '../../../dominio/preparacion.js';
import { articuloDe, type Receta, type Renglon, type Version } from '../../../dominio/receta.js';
import { ArmadorDePreparacion } from './armar-preparacion.js';
import type { DependenciasDePreparar } from './dependencias-de-preparar.js';

type Orden = OrdenesEntreModulos['produccion.cambiar_ingrediente'];

interface Cambio {
  preparacion: Preparacion;
  receta: Receta;
  version: Version;
  renglon: Renglon;
  datos: Orden['datos'];
}

/** La orden `produccion.cambiar_ingrediente`: «Usar otro ingrediente», solo entre los que la receta permite. */
export class CambiarIngrediente {
  private readonly armador: ArmadorDePreparacion;

  constructor(private readonly dependencias: DependenciasDePreparar) {
    this.armador = new ArmadorDePreparacion(dependencias);
  }

  /** La preparación no se corrige: se deja sin vigencia y se anota otra. @throws EleccionNoPermitida. */
  ejecutar(operador: Operador, datos: Orden['datos']): Promise<Orden['respuesta']> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const cambio = await this.leer(datos);
      const renglones = await this.cambiados(operador, cambio);
      await this.dependencias.preparaciones.cerrarDeLaLinea(datos.lineaDeVentaId);
      await this.dependencias.preparaciones.agregar({ ...cambio.preparacion, renglones }, operador.empresaId);
      return { cambiada: true as const };
    });
  }

  private async leer(datos: Orden['datos']): Promise<Cambio> {
    const preparacion = await this.dependencias.preparaciones.vigenteDe(datos.lineaDeVentaId);
    const hallada = preparacion && (await this.dependencias.recetas.version(preparacion.versionId));
    const renglon = hallada?.version.renglones.find((r) => r.id === datos.renglonId);
    if (!preparacion || !hallada || !renglon) throw new EleccionNoPermitida('Ese producto');
    return { preparacion, ...hallada, renglon, datos };
  }

  /** Las porciones del que se deja pasan al nuevo, sumadas a las que este ya tuviera. */
  private async cambiados(operador: Operador, cambio: Cambio): Promise<RenglonDePreparacion[]> {
    const { preparacion, receta, renglon, datos } = cambio;
    const suyo = (articuloId: string) =>
      preparacion.renglones.find((r) => r.renglonId === datos.renglonId && r.articuloId === articuloId && !r.quitado);
    const viejo = suyo(datos.de);
    const nuevo = renglon.articulos.find((a) => a.articuloId === datos.a);
    if (!viejo || !nuevo || datos.de === datos.a) throw new EleccionNoPermitida(receta.nombre);
    const previo = suyo(datos.a);
    const porciones = (r: RenglonDePreparacion) =>
      aCantidad(r.veces ?? deCantidad(BigInt(renglon.veces) * aCantidad(preparacion.cantidad)));
    const veces = deCantidad(porciones(viejo) + (previo ? porciones(previo) : 0n));
    const rendimiento = await this.armador.rendimiento(operador, articuloDe(receta), cambio.version);
    const cantidad = cantidadDePorciones(nuevo, veces, rendimiento);
    const escrito = { ...viejo, articuloId: nuevo.articuloId, unidadId: nuevo.unidadId, cantidad, veces };
    const [medido] = await this.armador.enUnidadBase(operador, [escrito]);
    if (!medido) throw new EleccionNoPermitida(receta.nombre);
    return [...preparacion.renglones.filter((r) => r !== viejo && r !== previo), medido];
  }
}
