import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { DatosDelPago } from '../../../dominio/solicitud-de-pago.js';
import type { RepositorioDePagos } from '../../puertos/puertos-de-pagos.js';
import type { AnotadorDePagos, PagoAnotado } from './anotador-de-pagos.js';
import { exigirMotivo, pagoVigenteBloqueado } from './pago-vigente.js';
import type { QuitadorDePagos } from './quitador-de-pagos.js';
import { avisosDeLaSalida } from './quitar-pago.js';
import { reversionesDeLoAbsorbido } from './retencion-absorbida.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  pagos: RepositorioDePagos;
  anotador: AnotadorDePagos;
  quitador: QuitadorDePagos;
  reloj: Reloj;
  publicadorEventos: PublicadorEventos;
}

export interface PeticionDeCorregir {
  pagoId: string;
  datos: DatosDelPago;
  motivo: string;
}

/** Corregir es quitar el pago y anotar otro que lo recuerda, por lo mismo que se entregó. */
export class CorregirPago {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar(operador: Operador, peticion: PeticionDeCorregir): Promise<PagoAnotado> {
    const { unidadDeTrabajo, pagos, anotador, quitador } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const motivo = exigirMotivo(peticion.motivo);
      const pago = await pagoVigenteBloqueado(pagos, peticion.pagoId);
      await quitador.quitar(operador, { pago, motivo, accion: 'corregir' });
      const { documentoId, sentido, id: corrigeAId, monto, retencionNoPracticada, tratoDeLaRetencion } = pago;
      const anotado = await anotador.anotar(operador, {
        ...{ documentoId, sentido, corrigeAId, notaId: pago.notaId ?? undefined, datos: peticion.datos },
        corregido: { monto, retencionNoPracticada, tratoDeLaRetencion },
      });
      await this.revertirLoAbsorbido(operador, anotado.pagoId);
      return { ...anotado, avisos: [...anotado.avisos, ...avisosDeLaSalida(pago)] };
    });
  }

  /** En una factura anulada la pérdida del pago nuevo tampoco existe. */
  private async revertirLoAbsorbido(operador: Operador, pagoId: string): Promise<void> {
    const { pagos, reloj, publicadorEventos } = this.dependencias;
    const nuevo = await pagos.buscar(pagoId);
    const documento = nuevo && (await pagos.bloquearDocumento(nuevo.documentoId));
    if (!documento?.anulado) return;
    const fecha = await reloj.hoy(operador);
    await publicadorEventos.publicar(reversionesDeLoAbsorbido(operador, { documento, pagos: [nuevo!], fecha }));
  }
}
