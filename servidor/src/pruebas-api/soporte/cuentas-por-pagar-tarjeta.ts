import { expect } from 'vitest';
import type { EscenarioDePagos } from './cuentas-por-pagar-pagar.js';

const RUTA_CUENTAS = '/api/bancos/cuentas-bancarias';
let secuencia = 0;

/** Una tarjeta de crédito nueva en la empresa de un escenario de pagos. */
export async function crearTarjeta(escenario: EscenarioDePagos, limite = '100000.00'): Promise<string> {
  const { cuerpo } = await escenario.propietario().get(`${RUTA_CUENTAS}/${escenario.cuentaBancariaId}`);
  const creada = await escenario.propietario().post(RUTA_CUENTAS, {
    nombre: `Visa de pagos ${++secuencia}`,
    bancoId: cuerpo.bancoId,
    numero: `7766554${secuencia}`,
    tipo: 'tarjeta_de_credito',
    ultimos4: '4242',
    limiteDeCredito: limite,
    diaDeCorte: 25,
    diasParaPagar: 20,
    observaciones: null,
    activo: true,
  });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  return creada.cuerpo.id;
}

/** Lo que el cuerpo de un pago con tarjeta lleva además de la forma. */
interface PagoConTarjeta {
  proveedorId: string;
  cuentaBancariaId: string;
  aplicaciones: Array<{ cargoId: string; monto: string }>;
}

/** El cuerpo de un pago con tarjeta; `cambios` suma o pisa campos (la fecha, por ejemplo). */
export const cuerpoDeTarjeta = (pago: PagoConTarjeta, cambios: Record<string, unknown> = {}) => ({
  forma: 'tarjeta',
  ...pago,
  ...cambios,
});
