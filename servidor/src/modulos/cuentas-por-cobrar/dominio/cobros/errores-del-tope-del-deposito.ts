import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { montoLegible } from '../../../core/compartido/dominio/monto-legible.js';
import { DatoInvalido } from '../../../core/compartido/dominio/errores.js';
import type { TopesDelDeposito } from './tope-del-deposito.js';

const enQuetzales = (centavos: number): string => montoLegible(deCentavos(centavos));
const enLetras = (fecha: string): string => fecha.split('-').reverse().join('/');

/** Se quiere depositar sin recibo más de lo que había de ventas de contado y otros movimientos. */
export class SinReciboSobreElTope extends DatoInvalido {
  readonly codigo = 'sin_recibo_sobre_el_tope';

  constructor(
    fecha: string,
    {
      deSuFechaCentavos,
      limitaUnDepositoPosterior,
    }: Pick<TopesDelDeposito, 'deSuFechaCentavos' | 'limitaUnDepositoPosterior'>,
  ) {
    const revise = limitaUnDepositoPosterior ? ' Un depósito posterior ya usó parte de ese dinero: revíselo.' : '';
    super(
      `Con fecha ${enLetras(fecha)} puede depositar hasta ${enQuetzales(deSuFechaCentavos)} de ventas de contado y otros movimientos.${revise}`,
      { campo: 'montoSinRecibo' },
    );
  }
}

export class SinReciboBajoElMinimo extends DatoInvalido {
  readonly codigo = 'sin_recibo_bajo_el_minimo';

  constructor(fecha: string, minimoCentavos: number) {
    super(
      `Con fecha ${enLetras(fecha)}, lo de ventas de contado y otros movimientos no puede ser menor que ${enQuetzales(minimoCentavos)}.`,
      { campo: 'montoSinRecibo' },
    );
  }
}

/** Lo que se deposita alcanza sin uno de los recibos marcados. */
export class ReciboDeSobra extends DatoInvalido {
  readonly codigo = 'recibo_de_sobra_en_el_deposito';

  constructor(totalCentavos: number, recibo: { numeroImpreso: string | null; montoCentavos: number }) {
    super(
      `Para depositar ${enQuetzales(totalCentavos)} no hace falta marcar el recibo ${recibo.numeroImpreso ?? 'sin número'} de ${enQuetzales(recibo.montoCentavos)}. Quítelo.`,
      { campo: 'cobroIds' },
    );
  }
}

/** El depósito pasa de lo guardado, o se anota tarde sobre lo que hay hoy, y no dice por qué. */
export class DepositoAnotadoSinMotivo extends DatoInvalido {
  readonly codigo = 'deposito_sobre_lo_guardado_sin_motivo';

  constructor(excesoCentavos: number, sobreElTopeCentavos: number) {
    const mensaje =
      sobreElTopeCentavos > 0
        ? `Son ${enQuetzales(sobreElTopeCentavos)} más de lo que hay hoy de ventas de contado. Si ya los había depositado ese día, escriba por qué se anota hasta ahora.`
        : `Se deposita ${enQuetzales(excesoCentavos)} más de lo que había guardado: escriba por qué.`;
    super(mensaje, { campo: 'motivoDeExceso' });
  }
}
