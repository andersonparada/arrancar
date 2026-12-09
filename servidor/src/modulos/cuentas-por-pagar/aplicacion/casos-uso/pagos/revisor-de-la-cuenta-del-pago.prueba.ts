import { describe, expect, it } from 'vitest';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { CuentaParaPagar } from '../../../../core/contratos/bancos.contratos.js';
import { CuentaDelPagoNoEsTarjeta, UseLaFormaTarjeta } from '../../../dominio/errores-de-pago-con-tarjeta.js';
import type { PeticionDePago } from './peticion-de-pago.js';
import { RevisorDeLaCuentaDelPago } from './revisor-de-la-cuenta-del-pago.js';

const operador = { usuarioId: 'u', cuentaId: 'c', empresaId: 'e', esSuperacceso: false } as Operador;

const cuenta = (cuentaBancariaId: string, tipo: CuentaParaPagar['tipo']): CuentaParaPagar => ({
  cuentaBancariaId,
  nombre: cuentaBancariaId,
  moneda: 'GTQ',
  bancoNombre: null,
  numero: '1',
  moneda: 'GTQ',
  saldoCentavos: 0,
  tipo,
  limiteDeCreditoCentavos: null,
  saldoPorPagarCentavos: null,
  chequeras: [],
});

/** Bancos ofrece una monetaria y una tarjeta; anota con qué opciones se le preguntó. */
class BancosFalso {
  opciones: { conTarjetas?: boolean } | undefined;
  llamadas = 0;
  async medios(_: Operador, __: string, opciones?: { conTarjetas?: boolean }) {
    this.llamadas++;
    this.opciones = opciones;
    return { cuentas: [cuenta('monetaria-1', 'monetaria'), cuenta('tarjeta-1', 'tarjeta_de_credito')] };
  }
}

const pago = (forma: 'cheque' | 'nota_de_debito' | 'tarjeta', cuentaBancariaId = 'monetaria-1'): PeticionDePago =>
  (forma === 'cheque'
    ? { forma, chequeraId: 'ch', proveedorId: 'p', aplicaciones: [] }
    : { forma, cuentaBancariaId, proveedorId: 'p', aplicaciones: [] }) as PeticionDePago;

const revisar = (bancos: BancosFalso, pedido: PeticionDePago) =>
  new RevisorDeLaCuentaDelPago(bancos).exigir(operador, { pedido, fecha: '2026-12-01' });

describe('la cuenta del pago', () => {
  it('la nota de débito de siempre rechaza una tarjeta y admite una cuenta de depósito', async () => {
    const bancos = new BancosFalso();

    await expect(revisar(bancos, pago('nota_de_debito', 'tarjeta-1'))).rejects.toThrow(UseLaFormaTarjeta);
    await expect(revisar(bancos, pago('nota_de_debito'))).resolves.toBeUndefined();
    expect(bancos.opciones).toEqual({ conTarjetas: true });
  });

  it('la forma tarjeta rechaza una cuenta de depósito y admite una tarjeta', async () => {
    const bancos = new BancosFalso();

    await expect(revisar(bancos, pago('tarjeta'))).rejects.toThrow(CuentaDelPagoNoEsTarjeta);
    await expect(revisar(bancos, pago('tarjeta', 'tarjeta-1'))).resolves.toBeUndefined();
  });

  it('una cuenta que Bancos no ofrece pasa: Bancos la rechaza al registrar', async () => {
    const bancos = new BancosFalso();

    await expect(revisar(bancos, pago('tarjeta', 'otra'))).resolves.toBeUndefined();
    await expect(revisar(bancos, pago('nota_de_debito', 'otra'))).resolves.toBeUndefined();
  });

  it('un cheque no consulta a Bancos', async () => {
    const bancos = new BancosFalso();

    await revisar(bancos, pago('cheque'));

    expect(bancos.llamadas).toBe(0);
  });
});
