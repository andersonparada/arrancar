import { diasEntre } from '../vencimiento.js';
import { sumar, type ClaseDeCartera, type ClienteDeCartera } from './cartera-al-corte.js';

/** Un anticipo de servicio vigente y lo que se hizo con su dinero hasta hoy. Dinero en centavos. */
export interface AnticipoDeServicio extends ClienteDeCartera {
  id: string;
  recibo: string;
  clase: ClaseDeCartera;
  fechaDelCobro: string;
  contrato: string | null;
  fechaPactada: string;
  montoCentavos: number;
  /** Aplicado a documentos formales. */
  facturadoCentavos: number;
  /** Aplicado a comprobantes de control. */
  conControlCentavos: number;
  devueltoCentavos: number;
  /** La serie y el número del recibo de anticipo (DTE), si lo hubo. */
  reciboDeAnticipo: string | null;
}

export interface OpcionesDeAnticipos {
  hoy: string;
  /** Una empresa no inscrita no emite factura: el comprobante de control ya liquida el anticipo (§3.9). */
  inscrita: boolean;
  incluirSinVencer: boolean;
}

const TEXTOS = {
  inscrita: {
    titulo: 'Anticipos con servicio vencido sin factura',
    ayuda:
      'Ya pasó la fecha pactada. Si el servicio se prestó, emita la factura (Ley del IVA, arts. 4 y 34) y aplíquele el anticipo. Si no se va a prestar, devuelva el dinero. Consulte a su contador.',
  },
  noInscrita: {
    titulo: 'Anticipos por liquidar',
    ayuda: 'Ya pasó la fecha pactada. Aplique el anticipo a la venta o devuelva el dinero.',
  },
};

function filaDe(anticipo: AnticipoDeServicio, { hoy, inscrita }: OpcionesDeAnticipos) {
  const { montoCentavos, facturadoCentavos, conControlCentavos, devueltoCentavos, fechaPactada } = anticipo;
  const liquidado = facturadoCentavos + devueltoCentavos + (inscrita ? 0 : conControlCentavos);
  const vencido = fechaPactada < hoy;
  return {
    ...anticipo,
    vencido,
    diasPasados: vencido ? diasEntre(fechaPactada, hoy) : null,
    sinFacturaCentavos: montoCentavos - liquidado,
  };
}

/** El reporte de control de los anticipos de servicio (§24.10-F3): debería estar vacío; primero lo más atrasado. */
export function armarAnticiposSinFactura(todos: readonly AnticipoDeServicio[], opciones: OpcionesDeAnticipos) {
  const pendientes = todos
    .map((anticipo) => filaDe(anticipo, opciones))
    .filter(({ sinFacturaCentavos }) => sinFacturaCentavos > 0)
    .sort((a, b) => a.fechaPactada.localeCompare(b.fechaPactada) || a.recibo.localeCompare(b.recibo, 'es'));
  const sinVencer = pendientes.filter(({ vencido }) => !vencido);
  const filas = opciones.incluirSinVencer ? pendientes : pendientes.filter(({ vencido }) => vencido);
  return {
    ...TEXTOS[opciones.inscrita ? 'inscrita' : 'noInscrita'],
    hoy: opciones.hoy,
    filas,
    totalCentavos: sumar(filas, (fila) => fila.sinFacturaCentavos),
    /** Los que se dejaron fuera por no haber llegado a su fecha. */
    porLlegar: opciones.incluirSinVencer
      ? null
      : { anticipos: sinVencer.length, montoCentavos: sumar(sinVencer, (fila) => fila.sinFacturaCentavos) },
  };
}
