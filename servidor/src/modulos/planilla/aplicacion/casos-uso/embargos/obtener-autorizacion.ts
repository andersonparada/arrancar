import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { esEmbargo } from '../../../dominio/datos-de-descuento.js';
import { proyectarDescuento, type VistaDeDescuentos } from '../../dto/descuento.dto.js';
import type { AutorizacionDeEmbargo, ResolucionRegistrada } from '../../puertos/puertos-de-embargos.js';
import { enLaBandeja } from './autorizaciones-en-la-bandeja.js';
import { exigirPermisosDeEmbargos, type DependenciasDeEmbargos } from './dependencias-de-embargos.js';
import { liberacionMedida, trasladoRevisado, type LoRevisado } from './lo-revisado.js';
import { devolucionRevisada, type DevolucionRevisada } from './revisar-devolucion.js';
import { claseRevisada, type ClaseRevisada } from './clase-revisada.js';

type Datos = { autorizacionId: string; vista: VistaDeDescuentos };

export class ObtenerAutorizacion {
  constructor(private readonly dependencias: DependenciasDeEmbargos) {}

  /**
   * Una solicitud con lo que hace falta para decidirla: la resolución que la sustenta (la suya o la de lo que pide
   * quitar), la orden y las demás órdenes de embargo de la persona, de cualquier estado.
   * @throws EmbargosSinPermiso, MontosSinPermiso o RecursoNoEncontrado.
   */
  ejecutar(operador: Operador, { autorizacionId, vista }: Datos) {
    exigirPermisosDeEmbargos(vista);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const { autorizaciones, consultas } = this.dependencias;
      const autorizacion = await autorizaciones.obtener(autorizacionId);
      if (!autorizacion) throw new RecursoNoEncontrado('La solicitud');
      const orden = await consultas.obtener(autorizacion.descuentoId);
      const todas = await consultas.listar({ trabajadorId: orden.trabajadorId });
      const otrasOrdenes = todas.filter((otra) => esEmbargo(otra.clase) && otra.id !== orden.id);
      const [enBandeja] = await enLaBandeja(this.dependencias, operador, [autorizacion]);
      return {
        autorizacion: enBandeja!,
        resolucion: await this.resolucionDe(autorizacion),
        orden: proyectarDescuento(orden, vista),
        loRevisado: await this.loRevisado(operador, autorizacion),
        otrasOrdenes: otrasOrdenes.map((otra) => proyectarDescuento(otra, vista)),
      };
    });
  }

  /** De una liberación, un traslado, una devolución de más o un cambio de clase por autorizar: lo que se ve y el resumen que se devuelve al autorizar (H2). */
  private async loRevisado(
    operador: Operador,
    autorizacion: AutorizacionDeEmbargo,
  ): Promise<LoRevisado | DevolucionRevisada | ClaseRevisada | null> {
    if (autorizacion.estado !== 'solicitada') return null;
    if (autorizacion.tipo === 'devolver_de_mas') {
      return devolucionRevisada(this.dependencias, operador, autorizacion);
    }
    if (autorizacion.tipo === 'corregir_clase') return claseRevisada(this.dependencias, operador, autorizacion);
    if (autorizacion.tipo === 'reasignar') return trasladoRevisado(this.dependencias, autorizacion);
    if (autorizacion.tipo !== 'liberar') return null;
    return (await liberacionMedida(this.dependencias, operador, autorizacion)).revisado;
  }

  private async resolucionDe(autorizacion: AutorizacionDeEmbargo): Promise<ResolucionRegistrada | null> {
    const { autorizaciones, resoluciones } = this.dependencias;
    const { resolucionId, dejaSinEfectoAId } = autorizacion;
    const quitada = dejaSinEfectoAId ? await autorizaciones.obtener(dejaSinEfectoAId) : null;
    const id = resolucionId ?? quitada?.resolucionId ?? null;
    return id ? resoluciones.obtener(id) : null;
  }
}
