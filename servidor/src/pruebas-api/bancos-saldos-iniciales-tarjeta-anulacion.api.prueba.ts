/** TC-4: anular con inverso una compra en cuotas del saldo inicial de una tarjeta (diseño de Bancos §4.4 y §5.3). */
import { beforeAll, describe, expect, it } from 'vitest';
import { anularPartida } from './soporte/anulaciones-de-apertura.js';
import { agregarPartida, empresaConInicio, guardarSaldo, partida } from './soporte/apertura-por-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearCuentaSinSaldo } from './soporte/escenarios-de-apertura.js';
import { type CuentaDePrueba } from './soporte/escenarios.js';
import { crearTarjeta, iniciarConciliacionDelCorte, registrarCorte } from './soporte/escenarios-de-tarjetas.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let bancoId = '';
const usuario = () => cuenta.propietario;

async function tarjetaConSaldo(saldo: string): Promise<string> {
  const tarjetaId = await crearTarjeta(usuario(), bancoId);
  expect((await guardarSaldo(usuario(), tarjetaId, saldo)).estado).toBe(200);
  return tarjetaId;
}

const compraEnCuotas = (cuotas: number, monto: string) => partida('compra_en_cuotas', { monto, cuotas });

beforeAll(async () => {
  cuenta = await empresaConInicio(entorno, { nombre: 'Anular cuotas', usuario: 'propietarioanularcuotas' });
  const monetariaId = await crearCuentaSinSaldo(usuario());
  bancoId = (await usuario().get(`/api/bancos/cuentas-bancarias/${monetariaId}`)).cuerpo.bancoId;
});

describe('anular una compra en cuotas del saldo inicial', () => {
  it('crea el inverso, quita las cuotas pendientes y baja el saldo por pagar', async () => {
    const tarjetaId = await tarjetaConSaldo('100.00');
    const agregada = await agregarPartida(usuario(), tarjetaId, compraEnCuotas(6, '600.00'));
    const movimientoId = agregada.cuerpo.partida.movimientoId as string;

    const anulada = await anularPartida(usuario(), { cuentaId: tarjetaId, movimientoId });
    const cuotas = await comoPropietario<{ id: string }>(
      'select id from bancos.cuotas_de_tarjeta where movimiento_id = $1',
      [movimientoId],
    );

    expect(anulada.estado).toBe(200);
    expect(anulada.cuerpo.inversoId).toBeTruthy();
    expect(cuotas).toEqual([]);
  });

  it('con una cuota ya facturada no se anula', async () => {
    const tarjetaId = await tarjetaConSaldo('100.00');
    const agregada = await agregarPartida(usuario(), tarjetaId, compraEnCuotas(2, '200.00'));
    const movimientoId = agregada.cuerpo.partida.movimientoId as string;
    const corte = await registrarCorte(usuario(), {
      cuentaBancariaId: tarjetaId,
      fechaDeCorte: '2026-01-14',
      saldoAlCorte: '200.00',
    });
    const iniciada = await iniciarConciliacionDelCorte(usuario(), tarjetaId, corte.cuerpo.id);
    const [primera] = iniciada.cuerpo.cuotasCandidatas as Array<{ id: string }>;
    await usuario().put(`/api/bancos/conciliaciones/${iniciada.cuerpo.id}/marcas`, {
      movimientoIds: [],
      cuotaIds: [primera!.id],
    });

    const anulada = await anularPartida(usuario(), { cuentaId: tarjetaId, movimientoId });

    expect(anulada.cuerpo.error.codigo).toBe('cuotas_ya_facturadas');
  });
});
