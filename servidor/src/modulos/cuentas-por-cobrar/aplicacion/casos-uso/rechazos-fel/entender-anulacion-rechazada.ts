import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { RECURSO_DE_VENTAS } from '../../apoyo/ventas/dependencias-de-ventas.js';
import { CasoDeUsoConFuncion, segunLaOperacion } from '../../guardia-de-funciones.js';
import {
  exigirAntesDeDescartar,
  exigirRechazoSinAtender,
  exigirVentaALaVista,
  type DependenciasDeDescartes,
} from '../../apoyo/rechazos-fel/dependencias.js';

/** «Entendido»: alguien sabe que la SAT no anuló, así que la venta sigue vigente y su IVA se debe. */
export class EntenderAnulacionRechazada extends CasoDeUsoConFuncion<{ ventaId: string }, void> {
  readonly requisito = segunLaOperacion('Solo deja constancia de que alguien vio el rechazo.');

  constructor(private readonly dependencias: DependenciasDeDescartes) {
    super(dependencias.guardia);
  }

  protected override antesDeAbrir = exigirAntesDeDescartar;

  /** @throws RecursoNoEncontrado, NoHayRechazoQueDescartar */
  protected async correr(operador: Operador, { ventaId }: { ventaId: string }): Promise<void> {
    await exigirVentaALaVista(this.dependencias, operador, ventaId);
    const { facturas, anulaciones, auditoria } = this.dependencias;
    const solicitud = await facturas.solicitudDeAnulacion(operador, ventaId);
    exigirRechazoSinAtender(solicitud);
    await anulaciones.atenderRechazadas(operador, ventaId);
    await auditoria.registrar({
      ...{ recurso: RECURSO_DE_VENTAS, registroId: ventaId, accion: 'cerrar' },
      motivo: 'Visto que la SAT no aceptó la anulación: la venta sigue vigente.',
      anterior: { rechazo: solicitud!.motivoDeRechazo },
    });
  }
}
