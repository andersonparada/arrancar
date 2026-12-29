import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { FilaDeLaBandeja, RepositorioDeBandeja } from '../../puertos/repositorio-de-bandeja.js';
import type { Intento } from '../../puertos/repositorio-del-envio.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  bandeja: RepositorioDeBandeja;
}

export class ListarSolicitudes {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar(operador: Operador, { estado }: { estado?: string }): Promise<FilaDeLaBandeja[]> {
    const { unidadDeTrabajo, bandeja } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => bandeja.listar(estado));
  }
}

export class ObtenerSolicitud {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar(operador: Operador, { solicitudId }: { solicitudId: string }) {
    const { unidadDeTrabajo, bandeja } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async (): Promise<FilaDeLaBandeja & { historial: Intento[] }> => {
      const fila = await bandeja.buscar(solicitudId);
      if (!fila) throw new RecursoNoEncontrado('La solicitud');
      return { ...fila, historial: await bandeja.intentosDe(solicitudId) };
    });
  }
}
