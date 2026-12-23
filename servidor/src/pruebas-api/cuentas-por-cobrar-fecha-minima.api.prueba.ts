/**
 * CXC-6: nada mueve un saldo inicial, ni se recibe dinero sin documento, con una fecha anterior al inicio; el propio
 * día de inicio se acepta.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { Respuesta } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { EscenarioDeCobrosApi, RUTA_DE_CARTERA as RUTA } from './soporte/escenario-de-cobros.js';
import {
  cargarSaldo,
  fijarElInicio,
  INICIO,
  solicitudDeFavor,
  solicitudDeSaldo,
} from './soporte/escenario-de-saldos-de-clientes.js';

const ANTES = '2025-12-20';
const entorno = usarEntornoApi();
let e: EscenarioDeCobrosApi;
let factura: string;
let notaInicial: string;
let favor: string;
let favorDeControl: string;

beforeAll(async () => {
  e = await EscenarioDeCobrosApi.preparar(entorno, 'cxcfechaminima');
  await fijarElInicio(e.escenario.cuenta);
  const cargar = (solicitud: Record<string, unknown>) => cargarSaldo(e.propietario, solicitud);
  factura = await cargar(solicitudDeSaldo(e.clienteId));
  notaInicial = await cargar(
    solicitudDeSaldo(e.clienteId, { tipo: 'nota_de_credito', numero: 'N-1', total: '50.00', saldoPendiente: '50.00' }),
  );
  favor = await cargar(solicitudDeFavor(e.clienteId));
  favorDeControl = await cargar(solicitudDeFavor(e.clienteId, { claseDelSaldoAFavor: 'pago_de_control' }));
});

const cargo = () => [{ cargoId: factura, monto: '10.00' }];
const operaciones: Array<[string, (fecha: string) => Promise<Respuesta>]> = [
  [
    'un cobro',
    (fecha) =>
      e.cobrar({
        forma: 'deposito',
        medio: 'transferencia',
        cuentaBancariaId: e.cuentaBancariaId,
        monto: '10.00',
        aplicaciones: cargo(),
        fecha,
      }),
  ],
  [
    'aplicar un saldo a favor',
    (fecha) => e.propietario.post(`${RUTA}/cobros/${favor}/aplicar`, { aplicaciones: cargo(), fecha }),
  ],
  [
    'aplicar un abono',
    (fecha) => e.propietario.post(`${RUTA}/abonos/${notaInicial}/aplicar`, { aplicaciones: cargo(), fecha }),
  ],
  [
    'un cruce',
    (fecha) =>
      e.propietario.post(`${RUTA}/cobros/${favorDeControl}/cruzar`, {
        cargoId: factura,
        monto: '10.00',
        motivo: 'Cruce',
        fecha,
      }),
  ],
  [
    'una diferencia menor',
    (fecha) =>
      e.propietario.post(`${RUTA}/ajustes`, { documentoId: factura, monto: '0.50', motivo: 'Centavos', fecha }),
  ],
  [
    'una devolución',
    (fecha) =>
      e.propietario.post(`${RUTA}/devoluciones`, {
        clienteId: e.clienteId,
        motivo: 'Devolver',
        medio: 'nota_de_debito',
        cuentaBancariaId: e.cuentaBancariaId,
        recibidoPor: 'Cliente',
        origenes: [{ cobroId: favor, monto: '10.00' }],
        fecha,
      }),
  ],
  [
    'un anticipo',
    (fecha) =>
      e.cobrar({
        forma: 'deposito',
        medio: 'transferencia',
        cuentaBancariaId: e.cuentaBancariaId,
        monto: '10.00',
        aplicaciones: [],
        anticipo: { naturaleza: 'bien' },
        claseDelSaldoAFavor: 'cobro',
        fecha,
      }),
  ],
];

const saldosAlCorte = async () =>
  (await e.propietario.get(`${RUTA}/clientes/${e.clienteId}/saldos?corte=2025-12-31`)).cuerpo;

describe('fecha mínima desde el inicio', () => {
  it.each(operaciones)('rechaza %s antes del inicio y la acepta ese día', async (_nombre, operar) => {
    const antes = await saldosAlCorte();
    const rechazada = await operar(ANTES);
    expect(rechazada.cuerpo.error?.codigo, JSON.stringify(rechazada.cuerpo)).toBe('fecha_anterior_al_inicio');
    const aceptada = await operar(INICIO);
    expect(aceptada.estado, JSON.stringify(aceptada.cuerpo)).toBeLessThan(300);
    expect(await saldosAlCorte()).toEqual(antes);
  });
});
