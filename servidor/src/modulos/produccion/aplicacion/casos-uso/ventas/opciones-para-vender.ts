import { unoPorUno } from '../../../../core/compartido/aplicacion/concurrencia.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PreguntasEntreModulos } from '../../../../core/contratos/mediador.contratos.js';
import type { OpcionesDeReceta, RenglonConOpciones } from '../../../../core/contratos/produccion.contratos.js';
import '../../../../core/contratos/produccion.contratos.js';
import { pideEleccion } from '../../../dominio/preparacion.js';
import { articuloDe, versionVigente, type Receta, type Renglon } from '../../../dominio/receta.js';
import type { DependenciasDePreparar } from './dependencias-de-preparar.js';

type Pregunta = PreguntasEntreModulos['produccion.opciones_para_vender'];

/** La pregunta `produccion.opciones_para_vender`: lo que se elige o se quita, sin cantidades ni costos. */
export class OpcionesParaVender {
  constructor(private readonly dependencias: Pick<DependenciasDePreparar, 'unidadDeTrabajo' | 'recetas'>) {}

  ejecutar(operador: Operador, { articuloIds, fecha }: Pregunta['datos']): Promise<Pregunta['respuesta']> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const alVender = await this.dependencias.recetas.recetasAlVender(articuloIds);
      const recetas = await unoPorUno(alVender, (receta) => this.deLaReceta(receta, fecha));
      return { recetas: recetas.filter((receta) => receta.renglones.length > 0) };
    });
  }

  private async deLaReceta(receta: Receta, fecha: string): Promise<OpcionesDeReceta> {
    const { id } = receta;
    const version = versionVigente(await this.dependencias.recetas.versiones(id), fecha);
    const preguntan = version?.renglones.filter((r) => pideEleccion(r) || r.sePuedeQuitar) ?? [];
    return {
      articuloId: articuloDe(receta),
      renglones: await unoPorUno(preguntan, (renglon) => this.deRenglon(renglon)),
    };
  }

  private async deRenglon(renglon: Renglon): Promise<RenglonConOpciones> {
    const seElige = pideEleccion(renglon);
    const ids = renglon.articulos.filter((a) => seElige || a.principal).map((a) => a.articuloId);
    const nombres = await this.dependencias.recetas.nombresDeArticulos(ids);
    const articulos = ids
      .flatMap((articuloId) => (nombres.has(articuloId) ? [{ articuloId, nombre: nombres.get(articuloId)! }] : []))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    const { id, nombre, veces, sePuedeQuitar } = renglon;
    return { renglonId: id!, nombre, veces, seElige, sePuedeQuitar, articulos };
  }
}
