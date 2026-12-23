import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Cobro } from '../../../dominio/cobros/cobro.js';
import { CobroRechazado, destinoDelDinero } from '../../../dominio/cobros/eventos-de-cobros.js';
import { datosDeCobroDto, lineaDeCobroDto, retencionDeCobroDto } from '../../dto/cobro.dto.js';
import type { AplicacionLeida } from '../../puertos/puertos-de-cobros.js';
import type { ConcesionDeUnCobro, ConcesionesAnuladas, RechazoPorGuardar } from '../../puertos/puertos-de-rechazos.js';
import { RECURSO_DE_COBROS } from './dependencias-de-cobros.js';
import type { DependenciasDeRechazar } from './dependencias-de-rechazos.js';

const RECURSO_DE_AJUSTES = 'cuentas-por-cobrar.ajustes';
const RECURSO_DE_CRUCES = 'cuentas-por-cobrar.cruces';

/** La auditoría de lo que el rechazo deshace y el evento de cada recibo, leídos antes de cambiar nada. */
export class RastroDelRechazo {
  constructor(private readonly dependencias: Pick<DependenciasDeRechazar, 'auditoria' | 'lecturas'>) {}

  /** Audita `anular` con causa «rechazo» cada recibo con sus líneas y devuelve sus eventos. */
  async dejar(operador: Operador, recibos: readonly Cobro[], rechazo: RechazoPorGuardar): Promise<CobroRechazado[]> {
    const eventos: CobroRechazado[] = [];
    for (const recibo of recibos) eventos.push(await this.deUnRecibo(operador, recibo, rechazo));
    return eventos;
  }

  async auditarConcesiones({ ajustes, cruces }: ConcesionesAnuladas, motivo: string): Promise<void> {
    await this.auditarAnulados(RECURSO_DE_AJUSTES, ajustes, motivo);
    await this.auditarAnulados(RECURSO_DE_CRUCES, cruces, motivo);
  }

  private async auditarAnulados(recurso: string, anulados: ConcesionDeUnCobro[], motivo: string): Promise<void> {
    for (const anterior of anulados) {
      await this.dependencias.auditoria.registrar({
        recurso,
        registroId: anterior.id,
        accion: 'anular',
        anterior,
        motivo,
      });
    }
  }

  private async deUnRecibo(operador: Operador, recibo: Cobro, rechazo: RechazoPorGuardar): Promise<CobroRechazado> {
    const { auditoria, lecturas } = this.dependencias;
    const aplicaciones = (await lecturas.aplicacionesDe(recibo.id)).filter(({ vigente }) => vigente);
    const retenciones = (await lecturas.retencionesDe(recibo.id)).filter(({ vigente }) => vigente);
    await auditoria.registrar({
      recurso: RECURSO_DE_COBROS,
      registroId: recibo.id,
      accion: 'anular',
      anterior: {
        ...datosDeCobroDto(recibo),
        causa: 'rechazo',
        aplicaciones: aplicaciones.map(lineaDeCobroDto),
        retenciones: retenciones.map(retencionDeCobroDto),
      },
      motivo: rechazo.motivo,
    });
    return eventoDelRechazo(operador, { recibo, rechazo, aplicaciones });
  }
}

interface ReciboRechazado {
  recibo: Cobro;
  rechazo: RechazoPorGuardar;
  aplicaciones: AplicacionLeida[];
}

function eventoDelRechazo(operador: Operador, { recibo, rechazo, aplicaciones }: ReciboRechazado): CobroRechazado {
  return new CobroRechazado({
    cobroId: recibo.id,
    empresaId: operador.empresaId,
    clienteId: recibo.clienteId,
    forma: recibo.forma,
    fechaDeRechazo: rechazo.fecha,
    montoCentavos: recibo.montoCentavos,
    movimientoDeRechazoId: rechazo.movimientoDeRechazoId,
    destinoDelDinero: destinoDelDinero(recibo),
    aplicaciones: aplicaciones.map(({ cargoId, montoCentavos }) => ({ cargoId, montoCentavos })),
  });
}
