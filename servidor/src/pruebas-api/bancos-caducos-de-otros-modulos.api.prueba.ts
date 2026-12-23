/**
 * Cheques caducos con cheques de Caja chica y de Cuentas por liquidar (QA-R2): los que su módulo no deja anular llegan con
 * `puedeAnular: false`, con ellos el lote no anula ninguno y sin ellos se anula.
 */

import { beforeAll, describe, expect, it } from 'vitest';
import {
  cambiosEnBase,
  EscenarioDeCajaChica,
  movimientoDeBancos,
  MODULOS_DE_CAJA_CHICA,
  sembrarVale,
} from './soporte/caja-chica-fondos.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';

const entorno = usarEntornoApi();
let e: EscenarioDeCajaChica;
let beneficiarioId: string;
let conceptoDeGastoId: string;

const CADUCO = '2026-01-10';

beforeAll(async () => {
  e = await EscenarioDeCajaChica.preparar(entorno, 'caducosdemodulos', [
    ...MODULOS_DE_CAJA_CHICA,
    'cuentas-por-liquidar',
  ]);
  const tercero = await e
    .propietario()
    .post('/api/terceros', { tipo: 'individual', nombres: 'Ana', apellidos: 'Caduca' });
  beneficiarioId = tercero.cuerpo.id;
  const concepto = await e.propietario().post('/api/libro-de-compras/conceptos-de-gasto', {
    nombre: 'Viáticos',
    tipoPorOmision: 'servicio',
    esProductoAgropecuario: false,
    esActivoFijo: false,
    activo: true,
  });
  conceptoDeGastoId = concepto.cuerpo.id;
});

/** El cheque de ese movimiento, pasado a una fecha que ya lo hace caduco. */
async function envejecido(movimientoId: string): Promise<string> {
  await comoPropietario('update bancos.movimientos set fecha = $2 where id = $1', [movimientoId, CADUCO]);
  return (await movimientoDeBancos(movimientoId)).cheque_id!;
}

async function chequeDeFondo(nombre: string, usado: boolean): Promise<string> {
  const fondo = await e.abrir(e.conCheque(nombre, { monto: '400.00' }));
  if (usado) await sembrarVale(fondo.id, e.cuenta.empresaId, '50.00');
  const [apertura] = await cambiosEnBase(fondo.id);
  return envejecido(apertura!.movimiento_id!);
}

async function chequeDeAnticipo(conGasto: boolean): Promise<string> {
  const creado = await e.propietario().post('/api/cuentas-por-liquidar/anticipos', {
    forma: 'cheque',
    chequeraId: e.chequeraId,
    beneficiarioId,
    esEmpleado: true,
    clase: 'viatico',
    descripcion: 'Viaje',
    monto: '100.00',
  });
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  if (conGasto) {
    await comoPropietario(
      `insert into cuentas_por_liquidar.gastos
         (empresa_id, cuenta_id, anticipo_id, clase, fecha, monto, descripcion, pagado_a, concepto_de_gasto_id,
          motivo_sin_documento, tratamiento_sin_documento, asignado_en, asignado_por)
       select a.empresa_id, $2, a.id, 'sin_documento', current_date, 10, 'Taxi', 'Taxista',
              $3,
              'No dio factura', 'no_deducible', now(), a.creado_por
         from cuentas_por_liquidar.anticipos a where a.id = $1`,
      [creado.cuerpo.id, e.cuenta.cuentaId, conceptoDeGastoId],
    );
  }
  return envejecido(creado.cuerpo.movimiento.id);
}

describe('cheques caducos de otros módulos', () => {
  it('los bloqueados llegan sin poder anularse y el lote con los demás se anula', async () => {
    const libres = [await chequeDeFondo('Fondo libre', false), await chequeDeAnticipo(false)];
    const bloqueados = [await chequeDeFondo('Fondo usado', true), await chequeDeAnticipo(true)];

    const { cuerpo } = await e.propietario().get('/api/bancos/cheques-caducos');

    const puede = new Map(
      (cuerpo.cheques as Array<{ chequeId: string; puedeAnular: boolean }>).map((c) => [c.chequeId, c.puedeAnular]),
    );
    expect(libres.map((id) => puede.get(id))).toEqual([true, true]);
    expect(bloqueados.map((id) => puede.get(id))).toEqual([false, false]);
    const lote = (chequeIds: string[]) =>
      e.propietario().post('/api/bancos/cheques/anular-en-lote', { chequeIds, motivo: 'Caducos' });
    expect((await lote([...libres, ...bloqueados])).estado).toBe(422);
    const anulado = await lote(libres);
    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
  });
});
