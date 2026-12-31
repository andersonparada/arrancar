import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Orden } from '../../../dominio/orden.js';
import type { OrdenDto, SolicitudDeOrden } from '../../dto/orden.dto.js';
import { armarOrden } from './armar-orden.js';
import { ordenLeida, type DependenciasDeArmado } from './dependencias.js';

export class CrearOrden {
  constructor(private readonly dependencias: DependenciasDeArmado) {}

  /** Nace en borrador, sin número. */
  ejecutar(operador: Operador, solicitud: SolicitudDeOrden): Promise<OrdenDto> {
    const { unidadDeTrabajo, repositorio } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { datos, lineas, montos } = await armarOrden(this.dependencias, { operador, solicitud, anterior: null });
      const orden = Orden.crear({ empresaId: operador.empresaId, cuentaId: operador.cuentaId, datos, montos });
      await repositorio.agregar(orden);
      await repositorio.reemplazarLineas(orden.id.valor, lineas);
      return ordenLeida(this.dependencias, orden.id.valor);
    });
  }
}
