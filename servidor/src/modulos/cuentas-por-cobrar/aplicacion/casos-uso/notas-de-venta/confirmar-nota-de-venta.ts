import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { SolicitudResuelta } from '../../../../core/contratos/facturacion-fel-ordenes.contratos.js';
import { RECURSO_DE_NOTAS_DE_VENTA, type DependenciasDeNotasDeVenta } from '../../apoyo/notas-de-venta/dependencias.js';
import { anotarLaNotaDeVenta } from '../../apoyo/notas-de-venta/anotar-la-nota.js';
import { CasoDeUsoConFuncion, segunLaOperacion } from '../../guardia-de-funciones.js';

/** La respuesta del certificador a una nota de débito o rebaja. Repetir el aviso no repite nada. */
export class ConfirmarNotaDeVenta extends CasoDeUsoConFuncion<SolicitudResuelta, void> {
  readonly requisito = segunLaOperacion('Anota la nota que ya se pidió al certificador.');

  constructor(private readonly dependencias: DependenciasDeNotasDeVenta) {
    super(dependencias.guardia);
  }

  protected async correr(operador: Operador, aviso: SolicitudResuelta): Promise<void> {
    if (aviso.recurso !== RECURSO_DE_NOTAS_DE_VENTA || aviso.operacion !== 'emitir') return;
    const { notas, ventas } = this.dependencias;
    const pedida = await notas.porId(aviso.documentoId);
    if (pedida) {
      // La venta primero: es el mismo orden de candados que al pedirla.
      await ventas.bloquearVenta(pedida.ventaId);
      const nota = (await notas.porId(pedida.id))!;
      if (nota.estado === 'en_tramite' && nota.solicitudId === aviso.solicitudId) {
        await anotarLaNotaDeVenta(this.dependencias, operador, { aviso, nota });
      }
    }
    aviso.acusarRecibo();
  }
}
