import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { destinoAlRechazar } from '../../../dominio/cobros/cheque-rechazado.js';
import { CobroRechazado } from '../../../dominio/cobros/eventos-de-cobros.js';
import { datosDeCobroDto, lineaDeCobroDto, retencionDeCobroDto } from '../../dto/cobro.dto.js';
import type { RechazoPorGuardar } from '../../puertos/puertos-de-rechazos.js';
import type { ReciboConSusAplicaciones } from './concesiones-del-rechazo.js';
import { RECURSO_DE_COBROS } from './dependencias-de-cobros.js';
import type { DependenciasDeRechazar } from './dependencias-de-rechazos.js';

/** La auditoría de cada recibo rechazado y su evento, leídos antes de cambiar nada. */
export class RastroDelRechazo {
  constructor(private readonly dependencias: Pick<DependenciasDeRechazar, 'auditoria' | 'lecturas' | 'rechazos'>) {}

  /** Audita `anular` con causa «rechazo» cada recibo con sus líneas y devuelve sus eventos. */
  async dejar(
    operador: Operador,
    recibos: readonly ReciboConSusAplicaciones[],
    rechazo: RechazoPorGuardar,
  ): Promise<CobroRechazado[]> {
    const eventos: CobroRechazado[] = [];
    for (const recibo of recibos) eventos.push(await this.deUnRecibo(operador, recibo, rechazo));
    return eventos;
  }

  private async deUnRecibo(
    operador: Operador,
    conSusAplicaciones: ReciboConSusAplicaciones,
    rechazo: RechazoPorGuardar,
  ): Promise<CobroRechazado> {
    const { recibo } = conSusAplicaciones;
    const { auditoria, lecturas, rechazos } = this.dependencias;
    const aplicaciones = (await lecturas.aplicacionesDe(recibo.id)).filter(({ vigente }) => vigente);
    const retenciones = (await lecturas.retencionesDe(recibo.id)).filter(({ vigente }) => vigente);
    await auditoria.registrar({
      recurso: RECURSO_DE_COBROS,
      registroId: recibo.id,
      accion: 'anular',
      anterior: {
        ...datosDeCobroDto(recibo),
        causa: 'rechazo',
        ...(rechazo.declaroQueSalioDeLaCaja ? { yaSalioDeLaCaja: true } : {}),
        aplicaciones: aplicaciones.map(lineaDeCobroDto),
        retenciones: retenciones.map(retencionDeCobroDto),
      },
      motivo: rechazo.motivo,
    });
    const ventaId = await rechazos.ventaDe(recibo.id);
    return eventoDelRechazo(operador, { ...conSusAplicaciones, rechazo, ventaId });
  }
}

interface ReciboRechazado extends ReciboConSusAplicaciones {
  rechazo: RechazoPorGuardar;
  ventaId: string | null;
}

function eventoDelRechazo(operador: Operador, datos: ReciboRechazado): CobroRechazado {
  const { recibo, rechazo, ventaId } = datos;
  const aplicaciones = datos.aplicaciones.filter(({ delSaldoAFavor }) => !delSaldoAFavor);
  const aplicado = aplicaciones.reduce((suma, { montoCentavos }) => suma + montoCentavos, 0);
  return new CobroRechazado({
    cobroId: recibo.id,
    empresaId: operador.empresaId,
    clienteId: recibo.clienteId,
    forma: recibo.forma,
    medio: recibo.medio,
    ventaId,
    fechaDeRechazo: rechazo.fecha,
    montoCentavos: recibo.montoCentavos,
    movimientoDeRechazoId: rechazo.movimientoDeRechazoId,
    destinoDelDinero: destinoAlRechazar(recibo, rechazo.movimientoDeRechazoId),
    aplicaciones: aplicaciones.map(({ cargoId, montoCentavos }) => ({ cargoId, montoCentavos })),
    saldoAFavorCentavos: recibo.montoCentavos - aplicado,
    esAnticipo: recibo.anticipo !== null,
  });
}
