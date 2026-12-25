import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { Caja } from '../../../dominio/caja.js';
import { CobroDirectoNoDisponible, VentaInvalida } from '../../../dominio/errores-de-ventas.js';
import { AutorizacionInvalida, AutorizacionRequerida } from '../../../dominio/errores-de-turnos.js';
import { huellaDeLaVentaDirecta } from '../../../dominio/cobros/controles-del-directo.js';
import { AVISO_DEL_SOBRANTE_DEL_DIA, avisoDeDineroYaContado } from '../../../dominio/conteos/papeles-atrasados.js';
import { MedioDePago } from '../../../dominio/medio-de-pago.js';
import { EscenarioDeVentasEnMemoria, P } from '../../../pruebas/escenario-de-ventas.js';
import { hashDeAutorizacionDeVenta } from '../../apoyo/ventas/hashes-de-venta.js';

const OTRO = randomUUID();
let e: EscenarioDeVentasEnMemoria;
let cajaId: string;
let tarjetaId: string;

const registrar = (cambios = {}) => e.registrar.ejecutar(e.operador, e.solicitud({ cajaId, ...cambios }));

beforeEach(async () => {
  e = await new EscenarioDeVentasEnMemoria().preparar();
  const directa = Caja.reconstruir({
    ...Caja.crear(e.empresa, {
      nombre: 'Venta directa',
      localidadId: null,
      bodegaId: null,
      activa: true,
    }).instantanea(),
    clase: 'directa',
  });
  await e.cajas.agregar(directa);
  cajaId = directa.id.valor;
  e.darPermisos(`${P}.ventas.vender-sin-turno`);
  e.paraVender.funcionesDeLaEmpresa = { caja: false, credito: true, cartera: true, controlDeExistencias: false };
  const tarjeta = MedioDePago.crear(
    e.empresa,
    { nombre: 'Tarjeta', esEfectivo: false, pideReferencia: true, activo: true },
    'tarjeta',
  ).instantanea();
  tarjetaId = tarjeta.id.valor;
  e.paraVender.medios.set(tarjetaId, tarjeta);
});

const pagoConTarjeta = {
  pagos: [{ medioId: '', monto: '50.00', recibido: null, referencia: 'R1', bancoDelCheque: null }],
};
const conTarjeta = () => ({ pagos: [{ ...pagoConTarjeta.pagos[0]!, medioId: tarjetaId }] });

async function autorizacion(clave: string, montoEnCentavos: number) {
  const emitida = await e.autorizaciones.emitir({
    empresaId: e.operador.empresaId,
    cajaId,
    accion: 'cobro_directo_sobre_tope',
    hashDeOperacion: huellaDeLaVentaDirecta(
      hashDeAutorizacionDeVenta({ accion: 'cobro_directo_sobre_tope', cajaId, referencia: clave, montoEnCentavos }),
    ),
    monto: (montoEnCentavos / 100).toFixed(2),
    solicitadaPor: e.operador.usuarioId,
    autorizadaPor: OTRO,
    autoaprobada: false,
  });
  return emitida.id;
}

describe('venta en la caja directa (§24.8-E)', () => {
  it('con Bancos activo solo admite efectivo; sin Bancos admite tarjeta', async () => {
    e.paraVender.topeDirecto = 100_000;
    e.paraVender.bancos = true;
    await expect(registrar(conTarjeta())).rejects.toThrow(CobroDirectoNoDisponible);
    await expect(registrar()).resolves.toMatchObject({ turnoId: null });

    e.paraVender.bancos = false;
    await expect(registrar(conTarjeta())).resolves.toMatchObject({ turnoId: null });
  });

  it('todo pago que no es efectivo lleva referencia, aunque el medio no la pida', async () => {
    e.paraVender.topeDirecto = 100_000;
    e.paraVender.bancos = false;
    const libre = MedioDePago.crear(
      e.empresa,
      { nombre: 'Transferencia', esEfectivo: false, pideReferencia: false, activo: true },
      'transferencia',
    ).instantanea();
    e.paraVender.medios.set(libre.id.valor, libre);
    const pagos = (referencia: string | null) => [
      { medioId: libre.id.valor, monto: '50.00', recibido: null, referencia, bancoDelCheque: null },
    ];

    await expect(registrar({ pagos: pagos(null) })).rejects.toThrow(VentaInvalida);
    await expect(registrar({ pagos: pagos('  ') })).rejects.toThrow(VentaInvalida);
    await expect(registrar({ pagos: pagos('T-1') })).resolves.toMatchObject({ turnoId: null });
  });

  it('sobre el tope pide la autorización de una segunda persona, ligada a la clave y al monto', async () => {
    e.paraVender.topeDirecto = 4_999;
    await expect(registrar()).rejects.toThrow(AutorizacionRequerida);
    const clave = randomUUID();
    const mala = await autorizacion(clave, 6_000);
    await expect(registrar({ claveDeIdempotencia: clave, autorizacionDeCobroDirectoId: mala })).rejects.toThrow(
      AutorizacionInvalida,
    );

    const buena = await autorizacion(clave, 5_000);
    const venta = await registrar({ claveDeIdempotencia: clave, autorizacionDeCobroDirectoId: buena });

    expect(venta.total).toBe('50.00');
  });

  it('frente a un conteo ajustado: avisa, o rechaza lo anterior a un sobrante (§24)', async () => {
    e.paraVender.topeDirecto = 100_000;
    e.ajustesDeConteo.vigentes = [{ tipo: 'saldo_inicial', fecha: '2026-11-21' }];
    await expect(registrar()).resolves.toMatchObject({ avisos: [avisoDeDineroYaContado('2026-11-21')] });
    e.ajustesDeConteo.vigentes = [{ tipo: 'sobrante', fecha: '2026-11-20' }];
    await expect(registrar()).resolves.toMatchObject({ avisos: [AVISO_DEL_SOBRANTE_DEL_DIA] });
    e.ajustesDeConteo.vigentes = [{ tipo: 'sobrante', fecha: '2026-11-21' }];
    await expect(registrar()).rejects.toMatchObject({ codigo: 'dinero_ya_anotado_como_sobrante' });
  });

  it('hasta el tope no pide autorización, y siempre queda en la auditoría con monto, medio y cliente', async () => {
    e.paraVender.topeDirecto = 5_000;
    const clienteId = randomUUID();
    e.paraVender.clientes.set(clienteId, { nombre: 'Ana Pérez' });

    const venta = await registrar({ clienteId });

    expect(e.auditoria.entradas).toHaveLength(1);
    expect(e.auditoria.entradas[0]).toMatchObject({
      recurso: 'cuentas-por-cobrar.ventas',
      registroId: venta.id,
      anterior: {
        cobroDirecto: {
          montoEnCentavos: 5_000,
          medios: [{ id: e.efectivoId, nombre: 'Efectivo' }],
          cliente: { id: clienteId, nombre: 'Ana Pérez' },
          autorizadoPor: null,
        },
      },
    });
  });

  it('una venta con turno no lleva estas reglas ni deja ese rastro', async () => {
    e.paraVender.funcionesDeLaEmpresa = { caja: true, credito: true, cartera: true, controlDeExistencias: false };
    e.paraVender.bancos = true;
    await e.registrar.ejecutar(e.operador, e.solicitud({ pagos: conTarjeta().pagos }));

    expect(e.auditoria.entradas).toEqual([]);
  });
});
