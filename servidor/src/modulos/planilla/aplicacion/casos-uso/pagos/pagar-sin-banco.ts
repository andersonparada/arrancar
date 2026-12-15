import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { avisosDeBancarizacion } from '../../../dominio/pagos/avisos-de-pago.js';
import type { ConstanciaDeEntrega, ReciboPorPagar } from '../../../dominio/pagos/datos-de-pago.js';
import { PagoSinBancoConBancosActivo } from '../../../dominio/pagos/errores-de-pago.js';
import { exigirPagador } from '../../../dominio/pagos/reglas-de-pago.js';
import { exigirConstancia } from '../../../dominio/pagos/reglas-de-retiro.js';
import type { PagoDto } from '../../dto/pago.dto.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
import { armarElPago, reservarElPago } from './armado-del-pago.js';
import {
  ejecutarUnaVezEnPagos,
  exigirMontosParaPagar,
  fechaDeOperacion,
  type DependenciasDePagos,
} from './dependencias-de-pagos.js';
import { fichaDelPagoPorId } from './ficha-del-pago.js';
import { RegistradorDePagos } from './registrador-de-pagos.js';

/** Un recibo pagado en efectivo y cómo constató la persona que lo recibió. */
export interface ReciboEntregado {
  reciboId: string;
  constancia: string;
}

export interface SolicitudSinBanco {
  /** Con ella, reintentar el mismo pedido devuelve lo ya hecho en vez de repetirlo (§11). */
  claveDeIdempotencia?: string | undefined;
  recibos: ReciboEntregado[];
  /** Quién paga el efectivo, en texto (P-5). */
  pagador: string;
  /** `AAAA-MM-DD`: hoy si falta; nunca futura. */
  fecha?: string | null;
}

/**
 * Paga en efectivo sin pasar por Bancos (P-5): solo si la empresa no tiene Bancos activo. Es el control más débil, así
 * que anota quién paga (en texto) y, de cada persona, si firmó o puso huella (D22-17); queda auditado y marcado en el
 * pago. Avisa de la bancarización cuando un recibo llega al umbral de ley (C8).
 */
export class PagarSinBanco {
  private readonly registrador: RegistradorDePagos;

  constructor(private readonly dependencias: DependenciasDePagos) {
    this.registrador = new RegistradorDePagos(dependencias);
  }

  /**
   * @throws MontosSinPermiso, PagoSinBancoConBancosActivo, PagadorInvalido, EntregaNoPosible, FechaDePagoInvalida,
   *   PeriodoContableCerrado, RecibosDelPagoInvalidos, RecursoNoEncontrado, ReciboYaPagado y ReciboNoPagable.
   */
  ejecutar(operador: Operador, datos: { solicitud: SolicitudSinBanco; vista: VistaDeMontos }): Promise<PagoDto> {
    exigirMontosParaPagar(datos.vista);
    const { solicitud, vista } = datos;
    const pagador = exigirPagador(solicitud.pagador);
    const constancias = new Map(solicitud.recibos.map((r) => [r.reciboId, exigirConstancia(r.constancia)]));
    return ejecutarUnaVezEnPagos(
      this.dependencias,
      { operador, clave: solicitud.claveDeIdempotencia, operacion: 'pagar_sin_banco' },
      async () => {
        if (await this.dependencias.bancos.estaActivo(operador)) throw new PagoSinBancoConBancosActivo();
        const fecha = await fechaDeOperacion(this.dependencias, operador, solicitud.fecha);
        const recibos = await this.registrador.recibosPagables(solicitud.recibos.map(({ reciboId }) => reciboId));
        const pago = await this.pagar(operador, { pagador, recibos, fecha, constancias });
        return fichaDelPagoPorId(this.dependencias, pago.id, { vista, avisos: await this.avisos(recibos, fecha) });
      },
    );
  }

  private async pagar(
    operador: Operador,
    datos: {
      pagador: string;
      recibos: ReciboPorPagar[];
      fecha: string;
      constancias: ReadonlyMap<string, ConstanciaDeEntrega>;
    },
  ) {
    const { pagador, recibos, fecha, constancias } = datos;
    const reservado = await reservarElPago(this.dependencias, fecha);
    const pago = await armarElPago(
      this.dependencias,
      { reservado, recibos, pago: { forma: 'efectivo_sin_banco', fecha, pagador } },
      { usuarioId: operador.usuarioId, constancias },
    );
    await this.registrador.guardar(operador, pago);
    return pago;
  }

  /** La bancarización por recibo (C8): un solo recibo en efectivo que llega al umbral. */
  private async avisos(recibos: ReciboPorPagar[], fecha: string) {
    const umbral = await this.dependencias.politicas.umbralDeBancarizacion(fecha);
    return avisosDeBancarizacion(
      recibos.map((recibo) => ({ nombre: recibo.nombreDelTrabajador, montoCentavos: recibo.netoCentavos })),
      umbral,
    );
  }
}
