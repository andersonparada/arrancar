import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import '../../../../core/contratos/cuentas-por-cobrar.contratos.js';
import type { OrdenesEntreModulos } from '../../../../core/contratos/mediador.contratos.js';
import type { RepositorioProductos } from '../../puertos/repositorio-productos.js';
import { CasoDeUsoConFuncion, exento, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';

type Orden = OrdenesEntreModulos['cuentas-por-cobrar.precios_de_articulos'];

interface Dependencias {
  guardia: GuardiaDeFunciones;
  repositorio: Pick<RepositorioProductos, 'conArticulo'>;
}

/** La orden `cuentas-por-cobrar.precios_de_articulos`: con varios productos, ninguno o precio pactado, no hay precio. */
export class PreciosDeArticulos extends CasoDeUsoConFuncion<Orden['datos'], Orden['respuesta']> {
  readonly requisito = exento('Catálogo de configuración: se mantiene aunque la función esté apagada');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  protected async correr(_operador: Operador, { articuloIds }: Orden['datos']): Promise<Orden['respuesta']> {
    const precios: Orden['respuesta']['precios'] = [];
    for (const articuloId of articuloIds) {
      const activos = (await this.dependencias.repositorio.conArticulo(articuloId))
        .map((producto) => producto.instantanea())
        .filter((producto) => producto.activo);
      const [unico, otro] = activos;
      if (!unico || otro || unico.precioAlVender) continue;
      precios.push({ articuloId, precio: unico.precio, claseFiscal: unico.claseFiscal });
    }
    return { precios };
  }
}
