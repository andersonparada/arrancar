import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { FilaDeSaldoInicial } from '../../aplicacion/puertos/puertos-de-saldos-iniciales.js';
import type { TipoDeSaldoInicial } from '../../dominio/saldos-iniciales/saldo-inicial.js';
import type { cobros } from './cobros.tablas.js';
import type { documentosDeCartera as documentos } from './documentos-de-cartera.tablas.js';

interface DocumentoLeido {
  documento: typeof documentos.$inferSelect;
  clienteNombre: string;
  saldo: string;
}

export function filaDeDocumento({ documento: d, clienteNombre, saldo }: DocumentoLeido): FilaDeSaldoInicial {
  const { id, clienteId, serie, numero, referencia, fechaEmision, vencimiento } = d;
  const { contrasenaDelCliente, fechaDeContrasena, fechaProbableDePago } = d;
  return {
    ...{ id, clienteId, clienteNombre, serie, numero, referencia, fechaEmision, vencimiento },
    ...{ contrasenaDelCliente, fechaDeContrasena, fechaProbableDePago },
    tipo: d.tipo as TipoDeSaldoInicial,
    totalCentavos: aCentavos(d.total),
    saldoAlInicioCentavos: aCentavos(d.saldoAlInicio ?? d.total),
    saldoActualCentavos: aCentavos(saldo),
    claseDelSaldoAFavor: null,
    ...SIN_ANTICIPO,
  };
}

const SIN_ANTICIPO = {
  anticipoDe: null,
  fechaPactadaDePrestacion: null,
  autorizacionDelAnticipo: null,
  serieDelAnticipo: null,
  numeroDelAnticipo: null,
};

const anticipoDe = (cobro: typeof cobros.$inferSelect) => ({
  anticipoDe: cobro.naturalezaDeAnticipo ?? ('ninguno' as const),
  fechaPactadaDePrestacion: cobro.fechaPactadaDePrestacion,
  autorizacionDelAnticipo: cobro.autorizacionFelDeAnticipo,
  serieDelAnticipo: cobro.serieDeAnticipo,
  numeroDelAnticipo: cobro.numeroDeAnticipo,
});

interface SaldoAFavorLeido {
  cobro: typeof cobros.$inferSelect;
  clienteNombre: string;
  libre: string;
}

export function filaDeSaldoAFavor({ cobro, clienteNombre, libre }: SaldoAFavorLeido): FilaDeSaldoInicial {
  const montoCentavos = aCentavos(cobro.monto);
  return {
    id: cobro.id,
    tipo: 'saldo_a_favor',
    clienteId: cobro.clienteId,
    clienteNombre,
    serie: null,
    numero: null,
    referencia: cobro.referencia,
    fechaEmision: cobro.fecha,
    vencimiento: null,
    totalCentavos: montoCentavos,
    saldoAlInicioCentavos: montoCentavos,
    saldoActualCentavos: aCentavos(libre),
    contrasenaDelCliente: null,
    fechaDeContrasena: null,
    fechaProbableDePago: null,
    claseDelSaldoAFavor: cobro.claseDeRecibo,
    ...anticipoDe(cobro),
  };
}
