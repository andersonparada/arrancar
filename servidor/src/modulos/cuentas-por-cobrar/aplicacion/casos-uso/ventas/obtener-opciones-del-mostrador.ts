import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { RenglonConOpciones } from '../../../../core/contratos/produccion.contratos.js';
import { CasoDeUsoConFuncion, exento, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';
import type { OrdenesDeProduccion } from '../../puertos/puertos-de-produccion.js';

interface Dependencias {
  guardia: GuardiaDeFunciones;
  produccion: Pick<OrdenesDeProduccion, 'opcionesParaVender'>;
  reloj: Reloj;
}

interface ProductoConDescarga {
  id: string;
  articuloId: string | null;
  descarga: string;
}

export interface OpcionesDelProductoDto {
  productoId: string;
  renglones: RenglonConOpciones[];
}

/** Lo que se pregunta al tocar un producto que se hace al momento; sin Recetas y producción, nada. */
export class ObtenerOpcionesDelMostrador extends CasoDeUsoConFuncion<ProductoConDescarga[], OpcionesDelProductoDto[]> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  protected async correr(operador: Operador, productos: ProductoConDescarga[]): Promise<OpcionesDelProductoDto[]> {
    const conReceta = productos.filter((p) => p.descarga === 'receta' && p.articuloId);
    if (conReceta.length === 0) return [];
    const articuloIds = [...new Set(conReceta.map((p) => p.articuloId!))];
    const fecha = await this.dependencias.reloj.hoy(operador);
    const recetas = await this.dependencias.produccion.opcionesParaVender(operador, { articuloIds, fecha });
    return conReceta.flatMap(({ id, articuloId }) => {
      const receta = recetas.find((r) => r.articuloId === articuloId);
      return receta ? [{ productoId: id, renglones: receta.renglones }] : [];
    });
  }
}
