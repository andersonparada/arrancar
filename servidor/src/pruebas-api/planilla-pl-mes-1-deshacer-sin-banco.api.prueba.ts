/** PL-MES-1: en un pago en efectivo sin banco, quien no recibió sale del pago y los demás quedan como estaban. */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { crearCuentaDeDetalle } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { PERMISOS_DE_PAGOS, RUTA_DE_PAGOS, estadoDe } from './planilla-pagos.soporte.js';
import {
  enlazarCuentas,
  iniciarContabilidad,
  ok,
  otraPersona,
  prepararEmpresa,
  type Empresa,
} from './planilla-pl8g-correccion.soporte.js';
import { RUTA_DE_PLANILLAS, crearPlanillaDeLaSemana, novedadDeDias } from './planilla-planillas.soporte.js';

const MOTIVO = { motivo: 'La persona no llegó a recibir el dinero' };
const entorno = usarEntornoApi();
let empresa: Empresa;
let segunda: string;
let aprobador: ClienteApi;
let sueldos: string;
let semana = 0;

beforeAll(async () => {
  empresa = await prepararEmpresa(entorno, 'deshacersinbanco', '2026-01-01');
  await iniciarContabilidad(empresa.cuenta, '2026-01-01', 'desde_la_carga');
  await enlazarCuentas(empresa);
  const { propietario } = empresa.cuenta;
  sueldos = await crearCuentaDeDetalle(propietario, { codigo: '1.4', nombre: 'Sueldos por pagar' });
  ok(await propietario.put('/api/contabilidad/enlaces/sueldos_por_pagar', { llave: null, cuentaId: sueldos }));
  segunda = await otraPersona(empresa);
  aprobador = await crearUsuarioConPermisos(entorno, empresa.cuenta, {
    nombres: 'Aprobador',
    apellidos: 'Sin banco',
    permisos: [...PERMISOS_DE_PAGOS, 'planilla.montos.ver', 'planilla.planillas.aprobar'],
  });
});

/** Una planilla de dos personas, aprobada y pagada en efectivo sin banco. */
async function pagoDeDosPersonas() {
  const { cuenta, escenario } = empresa;
  const n = semana++;
  const planilla = await crearPlanillaDeLaSemana(cuenta, escenario, n);
  const fecha = new Date(Date.UTC(2026, 2, 2 + 7 * n)).toISOString().slice(0, 10);
  const novedades = [escenario.trabajadorId, segunda].map((trabajadorId) => ({
    ...novedadDeDias(escenario, fecha),
    trabajadorId,
  }));
  ok(await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/novedades`, { novedades }));
  ok(await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/calcular`, {}));
  ok(
    await aprobador.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/aprobar`, {
      motivoBajoMinimo: 'Acuerdo de la finca por temporada baja',
    }),
  );
  const recibos = (await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${planilla.id}/recibos`)).cuerpo as Array<{
    id: string;
    neto: string;
  }>;
  const pago = await cuenta.propietario.post(`${RUTA_DE_PAGOS}/sin-banco`, {
    recibos: recibos.map(({ id }) => ({ reciboId: id, constancia: 'firma' })),
    pagador: 'Caja de la finca',
  });
  ok(pago);
  const centavos = recibos.map(({ neto }) => Math.round(Number(neto) * 100));
  return { planillaId: planilla.id, pagoId: pago.cuerpo.id as string, recibos, centavos };
}

const deshacer = (pagoId: string, reciboId: string) =>
  empresa.cuenta.propietario.post(`${RUTA_DE_PAGOS}/${pagoId}/entregas/deshacer`, { reciboId, ...MOTIVO });

/** Lo que las partidas de ese pago dejaron en la caja y en sueldos por pagar, en centavos (Debe menos Haber). */
async function saldosDelPago(pagoId: string) {
  const lineas = await comoPropietario<{ cuenta: string; centavos: number }>(
    `select l.cuenta_id as cuenta, round(sum(l.debe - l.haber) * 100)::int as centavos
       from contabilidad.lineas_de_partida l
       join contabilidad.partidas p on p.id = l.partida_id and p.empresa_id = l.empresa_id
      where p.estado = 'contabilizada' and p.origen_documento_id = $1 group by l.cuenta_id`,
    [pagoId],
  );
  const de = (cuenta: string) => lineas.find((l) => l.cuenta === cuenta)?.centavos ?? 0;
  return { caja: de(empresa.caja), sueldos: de(sueldos) };
}

describe('deshacer la entrega de una persona en el efectivo sin banco', () => {
  it('sale solo ella: su recibo queda por pagar, la otra firma se conserva y la partida vuelve su parte', async () => {
    const { planillaId, pagoId, recibos, centavos } = await pagoDeDosPersonas();

    const deshecho = await deshacer(pagoId, recibos[0]!.id);

    ok(deshecho);
    expect(deshecho.cuerpo).toMatchObject({ estado: 'vigente', monto: (centavos[1]! / 100).toFixed(2) });
    const porRecibo = new Map(
      (deshecho.cuerpo.recibos as Array<{ reciboId: string; vigente: boolean; constancia: string | null }>).map((r) => [
        r.reciboId,
        r,
      ]),
    );
    expect(porRecibo.get(recibos[0]!.id)).toMatchObject({ vigente: false, constancia: 'firma' });
    expect(porRecibo.get(recibos[1]!.id)).toMatchObject({ vigente: true, constancia: 'firma' });
    expect((await estadoDe(planillaId)).planilla).toBe('aprobada');
    expect(await saldosDelPago(pagoId)).toEqual({ caja: -centavos[1]!, sueldos: centavos[1] });
    expect((await deshacer(pagoId, recibos[0]!.id)).cuerpo.error.codigo).toBe('entrega_no_esta_marcada');

    const otraVez = await empresa.cuenta.propietario.post(`${RUTA_DE_PAGOS}/sin-banco`, {
      recibos: [{ reciboId: recibos[0]!.id, constancia: 'huella' }],
      pagador: 'Caja de la finca',
    });
    ok(otraVez);
    const anulado = await empresa.cuenta.propietario.post(`${RUTA_DE_PAGOS}/${pagoId}/anular`, MOTIVO);
    ok(anulado);
    expect(await saldosDelPago(pagoId)).toEqual({ caja: 0, sueldos: 0 });
    const planillas = await comoPropietario<{ estado_de_pago: string }>(
      `select estado_de_pago from planilla.recibos where id = any($1::uuid[]) order by estado_de_pago`,
      [recibos.map(({ id }) => id)],
    );
    expect(planillas.map((r) => r.estado_de_pago)).toEqual(['pagado', 'pendiente']);
  });

  it('si era la única persona que quedaba, el pago se anula y la partida queda en cero', async () => {
    const { pagoId, recibos } = await pagoDeDosPersonas();
    ok(await deshacer(pagoId, recibos[0]!.id));

    const ultima = await deshacer(pagoId, recibos[1]!.id);

    ok(ultima);
    expect(ultima.cuerpo.estado).toBe('anulado');
    expect(await saldosDelPago(pagoId)).toEqual({ caja: 0, sueldos: 0 });
  });

  it('la aplicación no deja el monto del pago distinto de sus recibos', async () => {
    const { pagoId } = await pagoDeDosPersonas();

    await expect(comoPropietario(`update planilla.pagos set monto = 1 where id = $1`, [pagoId])).rejects.toThrow(
      'monto_de_pago_no_cuadra',
    );
  });
});
