import { TipoDeCambio } from '../../core/compartido/dominio/tipo-de-cambio.js';
import type { PartidaEnMonedaExtranjera } from '../../core/contratos/multimoneda.contratos.js';
import type { EntradaDelDiferencial } from './calcular-diferencial.js';
import type { NombreDelMetodo, TiposDeLaMoneda } from './metodos/metodo-de-diferencial.js';

export const tipo = (texto: string): TipoDeCambio => TipoDeCambio.crear(texto);

/** Una partida en dólares con valores por omisión; cada prueba cambia lo que le importa. */
export function partida(cambios: Partial<PartidaEnMonedaExtranjera> = {}): PartidaEnMonedaExtranjera {
  return {
    modulo: 'cuentas-por-pagar',
    recurso: 'cuentas-por-pagar.documentos',
    registroId: 'doc-1',
    descripcion: 'Factura 1',
    ruta: null,
    moneda: 'USD',
    monetaria: true,
    naturaleza: 'cuenta_por_pagar',
    sentido: 'pasivo',
    forma: 'partida',
    fechaDeOrigen: '2026-11-10',
    valorOriginalEnQuetzalesCentavos: 770000,
    montoOriginalCentavos: 100000,
    saldoAlInicioCentavos: 0,
    saldoAlFinalCentavos: 100000,
    ...cambios,
  };
}

export function tiposDe(inicio: string | null, cierre: string): TiposDeLaMoneda {
  return { inicio: inicio ? tipo(inicio) : null, cierre: tipo(cierre) };
}

/** La entrada del cálculo de un mes de dólares. */
export function entrada(
  metodo: NombreDelMetodo,
  partidas: PartidaEnMonedaExtranjera[],
  mes: { desde: string; inicio: string | null; cierre: string },
): EntradaDelDiferencial {
  return { metodo, partidas, tipos: new Map([['USD', tiposDe(mes.inicio, mes.cierre)]]), desde: mes.desde };
}
