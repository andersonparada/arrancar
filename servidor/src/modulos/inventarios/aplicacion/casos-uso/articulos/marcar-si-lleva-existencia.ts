import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { OrdenesEntreModulos } from '../../../../core/contratos/mediador.contratos.js';
import type { DependenciasDelKardex } from '../../kardex/dependencias-del-kardex.js';
import type { ExistenciaDeArticulos } from '../../puertos/existencia-de-articulos.js';

type Orden = OrdenesEntreModulos['inventarios.marcar_si_lleva_existencia'];

export interface DependenciasDeExistenciaDeArticulos extends Pick<
  DependenciasDelKardex,
  'unidadDeTrabajo' | 'almacen' | 'auditoria'
> {
  articulos: ExistenciaDeArticulos;
}

/**
 * La orden `inventarios.marcar_si_lleva_existencia` (PRO-0c): lo que se hace al vender deja de llevar existencia. No
 * mueve nada: lo que quede en bodega se puede sacar.
 */
export class MarcarSiLlevaExistencia {
  constructor(private readonly dependencias: DependenciasDeExistenciaDeArticulos) {}

  /** @throws RecursoNoEncontrado si el artículo no existe en la empresa. */
  ejecutar(operador: Operador, { articuloId, llevaExistencia }: Orden['datos']): Promise<Orden['respuesta']> {
    const { unidadDeTrabajo, almacen, auditoria, articulos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      // Con el candado del artículo: no se cruza con una entrada en camino.
      await almacen.bloquear([articuloId]);
      const anterior = await articulos.obtener(articuloId);
      if (!anterior) throw new RecursoNoEncontrado('El artículo');
      if (anterior.llevaExistencia === llevaExistencia) return { cambio: false };
      await articulos.marcar(articuloId, llevaExistencia);
      await auditoria.registrar({
        recurso: 'inventarios.articulos',
        registroId: articuloId,
        accion: llevaExistencia ? 'reactivar' : 'inactivar',
        anterior,
        motivo: llevaExistencia ? 'Vuelve a llevar existencia' : 'Se hace al vender: no lleva existencia',
      });
      return { cambio: true };
    });
  }
}
