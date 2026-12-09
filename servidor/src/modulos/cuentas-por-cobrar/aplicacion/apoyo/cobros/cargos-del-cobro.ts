import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { exigirCargoDelCobro, type CargoParaCobrar } from '../../../dominio/cobros/lineas-del-cobro.js';
import { CargoNoDisponible } from '../../../dominio/errores-de-aplicaciones.js';
import type { ConsultasDeDocumentos } from '../../puertos/puertos-de-consultas.js';
import type { RepositorioDeDocumentos } from '../../puertos/puertos-de-documentos.js';

/** Lo que el cobro lee de los cargos del cliente: los bloquea y trae lo que falta cobrar de cada uno. */
export class CargosDelCobro {
  constructor(
    private readonly dependencias: { documentos: RepositorioDeDocumentos; consultas: ConsultasDeDocumentos },
  ) {}

  /**
   * Bloquea los cargos en orden de id (así dos cobros a la vez no se cruzan, ni con una aplicación de abono) y los
   * lee ya bloqueados. `indices` dice en qué línea del cobro vino cada cargo, para señalar el campo del error.
   * @throws CargoNoDisponible, CargoDeControlEnReciboDeCobro
   */
  async cargar(clienteId: string, indices: ReadonlyMap<string, number>): Promise<Map<string, CargoParaCobrar>> {
    const cargos = new Map<string, CargoParaCobrar>();
    for (const id of [...indices.keys()].sort()) {
      const indice = indices.get(id)!;
      const documento = await this.dependencias.documentos.buscarPorId(id, true);
      if (!documento) throw new CargoNoDisponible(null, indice);
      exigirCargoDelCobro(documento, clienteId, indice);
      cargos.set(id, { documento, saldoCentavos: await this.saldoDe(id) });
    }
    return cargos;
  }

  private async saldoDe(id: string): Promise<number> {
    const fila = await this.dependencias.consultas.buscar(id);
    if (!fila) throw new RecursoNoEncontrado('El documento');
    return fila.saldoCentavos;
  }
}
