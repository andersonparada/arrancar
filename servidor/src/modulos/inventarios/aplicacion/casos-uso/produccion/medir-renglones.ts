import { unoPorUno } from '../../../../core/compartido/aplicacion/concurrencia.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { OrdenesEntreModulos } from '../../../../core/contratos/mediador.contratos.js';
import { deDiezmilesimas } from '../../../dominio/decimales.js';
import { ResolutorDeRenglones } from '../../kardex/resolutor-de-renglones.js';
import type { SaldosParaMedir } from '../../puertos/saldos-para-medir.js';
import type { DependenciasDeProduccion } from './dependencias-de-produccion.js';

type Orden = OrdenesEntreModulos['inventarios.medir_renglones'];

type Dependencias = Pick<DependenciasDeProduccion, 'unidadDeTrabajo' | 'catalogos'> & { saldos: SaldosParaMedir };

/** La orden `inventarios.medir_renglones`: la cantidad en la unidad base y el costo promedio de cada artículo. */
export class MedirRenglones {
  private readonly resolutor: ResolutorDeRenglones;

  constructor(private readonly dependencias: Dependencias) {
    this.resolutor = new ResolutorDeRenglones(dependencias.catalogos);
  }

  /** @throws RecursoNoEncontrado, ElementoInactivo, UnidadSinConversion. */
  ejecutar(operador: Operador, { renglones, aceptarInactivos }: Orden['datos']): Promise<Orden['respuesta']> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const medidos = await this.resolutor.enUnidadBase(renglones, aceptarInactivos);
      const ids = [...new Set(medidos.map((medido) => medido.articulo.id))];
      const saldos = new Map(await unoPorUno(ids, async (id) => [id, await this.dependencias.saldos.de(id)] as const));
      return {
        renglones: medidos.map(({ articulo, cantidad }) => ({
          articuloId: articulo.id,
          unidadBaseId: articulo.unidadBaseId,
          manejaLotes: articulo.manejaLotes,
          manejaVencimiento: articulo.manejaVencimiento ?? false,
          cantidadBase: deDiezmilesimas(cantidad),
          ...saldos.get(articulo.id)!,
        })),
      };
    });
  }
}
