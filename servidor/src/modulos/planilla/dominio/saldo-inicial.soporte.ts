import { CAMPOS_DE_DINERO, type DatosDeSaldoInicial } from './saldo-inicial.js';

/** Los datos de un saldo inicial en cero y sin días suspendidos declarados, con lo que cada prueba cambie. */
export const datosDeSaldoDePrueba = (cambios: Partial<DatosDeSaldoInicial> = {}): DatosDeSaldoInicial => ({
  ...(Object.fromEntries(CAMPOS_DE_DINERO.map((campo) => [campo, '0.00'])) as Record<
    (typeof CAMPOS_DE_DINERO)[number],
    string
  >),
  diasDeVacacionesPendientes: '0.00',
  diasGozadosACuenta: null,
  diasSuspendidosDesdeDic: null,
  diasSuspendidosDesdeJul: null,
  ...cambios,
});
