import type { AvisoDeBancos } from '../../core/contratos/bancos.contratos.js';
import { montoLegible } from '../../core/compartido/dominio/monto-legible.js';
import { aCentavos } from '../dominio/centavos.js';
import { TIPO_TARJETA } from '../dominio/datos-de-tarjeta.js';
import type { ConsultasMovimientos } from './puertos/consultas-movimientos.js';

export const CODIGO_DE_LIMITE_DE_TARJETA = 'cargo_pasa_el_limite_de_la_tarjeta';

interface CargoPorRegistrar {
  cuentaBancariaId: string;
  fecha: string;
  /** Lo que sube el saldo por pagar: el monto de un cargo (débito); un abono no avisa. */
  monto: string;
}

/**
 * Aviso que no bloquea al cargar una tarjeta de crédito (§4.1 y §4.3): el saldo por pagar a la fecha más el cargo pasa
 * el límite de crédito. Una tarjeta no tiene sobregiro: el emisor decide si rechaza el cargo. Se calcula antes de guardar.
 */
export class AvisoDeLimiteDeTarjeta {
  constructor(private readonly consultas: ConsultasMovimientos) {}

  async avisos({ cuentaBancariaId, fecha, monto }: CargoPorRegistrar): Promise<AvisoDeBancos[]> {
    const { tipo, limiteDeCredito } = await this.consultas.perfilDe(cuentaBancariaId);
    if (tipo !== TIPO_TARJETA || limiteDeCredito === null) return [];
    const saldoPorPagar = -aCentavos(await this.consultas.saldoAlFinDe(cuentaBancariaId, fecha));
    if (saldoPorPagar + aCentavos(monto) <= aCentavos(limiteDeCredito)) return [];
    return [
      {
        codigo: CODIGO_DE_LIMITE_DE_TARJETA,
        mensaje: `El cargo pasa el límite de crédito de ${montoLegible(limiteDeCredito)}; el emisor puede rechazarlo.`,
      },
    ];
  }
}
