import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { NoHayRechazoQueDescartar } from '../../../dominio/errores-de-facturas.js';
import { RECURSO_DE_TRAMITES } from '../../apoyo/ventas/tramites/dependencias-de-tramites.js';
import { CasoDeUsoConFuncion, segunLaOperacion } from '../../guardia-de-funciones.js';
import {
  exigirAntesDeDescartar,
  exigirRechazoSinAtender,
  exigirVentaALaVista,
  type DependenciasDeDescartes,
} from '../../apoyo/rechazos-fel/dependencias.js';

export interface DescarteDeDevolucion {
  ventaId: string;
  motivo: string;
  mercaderiaEnBodega: boolean;
}

/** La devolución con nota rechazada que no se va a repetir; queda dicho si la mercadería ya volvió. */
export class DescartarNotaDeDevolucion extends CasoDeUsoConFuncion<DescarteDeDevolucion, void> {
  readonly requisito = segunLaOperacion('Cierra una devolución que nunca se registró.');

  constructor(private readonly dependencias: DependenciasDeDescartes) {
    super(dependencias.guardia);
  }

  protected override antesDeAbrir = exigirAntesDeDescartar;

  /** @throws RecursoNoEncontrado, NoHayRechazoQueDescartar */
  protected async correr(operador: Operador, pedido: DescarteDeDevolucion): Promise<void> {
    const { ventaId, motivo, mercaderiaEnBodega } = pedido;
    await exigirVentaALaVista(this.dependencias, operador, ventaId);
    const { tramites, notasDeDevolucion, auditoria } = this.dependencias;
    const tramite = await tramites.ultimoDeLaVenta(ventaId, 'devolver');
    if (tramite?.estado !== 'rechazado') throw new NoHayRechazoQueDescartar();
    exigirRechazoSinAtender(await notasDeDevolucion.deLaNota(operador, tramite.id));
    await notasDeDevolucion.cerrar(operador, tramite.id);
    await auditoria.registrar({
      ...{ recurso: RECURSO_DE_TRAMITES, registroId: tramite.id, accion: 'cerrar', motivo },
      anterior: { ventaId, rechazo: tramite.porQueFalta, mercaderiaEnBodega },
    });
  }
}
