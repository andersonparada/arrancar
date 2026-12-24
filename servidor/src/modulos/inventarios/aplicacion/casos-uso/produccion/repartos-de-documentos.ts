import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { OrdenesEntreModulos } from '../../../../core/contratos/mediador.contratos.js';
import { EmisorDeCostos } from '../../kardex/emisor-de-costos.js';
import type { DependenciasDeProduccion } from './dependencias-de-produccion.js';
import { unoPorUno } from '../../../../core/compartido/aplicacion/concurrencia.js';

type Orden = OrdenesEntreModulos['inventarios.repartos_de_documentos'];

/** La orden `inventarios.repartos_de_documentos`: lee el reparto de costos adicionales y rebajas ya registrados. */
export class RepartosDeDocumentos {
  constructor(private readonly dependencias: DependenciasDeProduccion) {}

  ejecutar(operador: Operador, { documentoIds }: Orden['datos']): Promise<Orden['respuesta']> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const porDocumento = await unoPorUno(documentoIds, (id) => this.delDocumento(id));
      return { repartos: porDocumento.flat() };
    });
  }

  private async delDocumento(documentoId: string): Promise<Orden['respuesta']['repartos']> {
    const guardados = await this.dependencias.almacen.movimientosDelDocumento(documentoId);
    const movimientos = guardados.filter((m) => m.tipo === 'valor' && m.movimientoDeOrigenId);
    if (movimientos.length === 0) return [];
    // La fecha solo sirve para llevar costos a las obras, y aquí no se llevan.
    const { repartos } = await new EmisorDeCostos(this.dependencias).repartosDelDocumento({
      documentoId,
      fecha: movimientos[0]!.fecha,
      movimientos,
    });
    return repartos.map((reparto) => ({ ...reparto, documentoId }));
  }
}
