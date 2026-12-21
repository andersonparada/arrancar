/**
 * La deuda con el patrono se carga y se cobra contra el mismo rol (PL-CT, NIIF para las PYMES 11): el faltante cobrado al
 * custodio carga `prestamos_y_deudas_de_empleados` y el descuento de la planilla lo abona, con el tercero del trabajador.
 * Con el rol enlazado el saldo por tercero queda en cero en esa cuenta; sin enlazarlo, en `cuentas_por_cobrar_a_empleados`.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { crearCuentaDeDetalle } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { prepararContabilidadDePlanilla, type ContabilidadDePlanilla } from './contabilidad-planilla.soporte.js';
import { crearDescuento, planillaConDias, prestamoDe } from './planilla-descuentos.soporte.js';
import {
  PERMISOS_DE_PAGOS,
  RUTA_DE_PAGOS,
  RUTA_DE_RETIROS,
  fijarTopeDeRetiros,
  planillaAprobada,
} from './planilla-pagos.soporte.js';

const entorno = usarEntornoApi();
let contabilidad: ContabilidadDePlanilla;
let supervisor: ClienteApi;
let custodioId: string;
let semana = 0;

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba'`, []);
});

beforeAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba'`, []);
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: 'Acuerdo de prueba',
  });
  if (cifra.estado !== 201) throw new Error(`Cifra: ${cifra.estado} ${JSON.stringify(cifra.cuerpo)}`);
  contabilidad = await prepararContabilidadDePlanilla(entorno, {
    nombre: 'Deuda del patrono',
    usuario: 'deudapatrono',
  });
  const { cuenta, enlazar } = contabilidad;
  await fijarTopeDeRetiros(entorno, cuenta.empresaId, 'sin_tope');
  const efectivo = await crearCuentaDeDetalle(cuenta.propietario, { codigo: '1.8', nombre: 'Efectivo para planilla' });
  await enlazar('efectivo_para_planilla', null, efectivo);
  supervisor = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Supervisor',
    apellidos: 'De la deuda',
    permisos: [...PERMISOS_DE_PAGOS, 'planilla.montos.ver', 'planilla.pagos.pagar', 'planilla.pagos.anular'],
  });
  custodioId = (await operadorDeLaCuenta(cuenta)).usuarioId;
});

/** Debe menos Haber, en centavos, de la cuenta para ese tercero. */
async function saldoDelTercero(cuentaId: string, terceroId: string): Promise<number> {
  const [fila] = await comoPropietario<{ saldo: string }>(
    `select coalesce(sum(round((l.debe - l.haber) * 100)), 0)::text as saldo
       from contabilidad.lineas_de_partida l
       join contabilidad.partidas p on p.id = l.partida_id and p.empresa_id = l.empresa_id
      where l.cuenta_id = $1 and l.tercero_id = $2 and p.estado = 'contabilizada'`,
    [cuentaId, terceroId],
  );
  return Number(fila!.saldo);
}

/** Un retiro de efectivo cuyo faltante de Q500.00 se le cobra al trabajador como custodio. */
async function faltanteCobradoAlTrabajador() {
  const { cuenta, escenario, aprobador, chequeraId } = contabilidad;
  const { reciboId, netoCentavos } = await planillaAprobada(cuenta, { escenario, semana: semana++, aprobador });
  const retiro = await cuenta.propietario.post(RUTA_DE_RETIROS, {
    forma: 'cheque',
    chequeraId,
    monto: '3000.00',
    custodioUsuarioId: custodioId,
  });
  expect(retiro.estado, JSON.stringify(retiro.cuerpo)).toBe(201);
  const reparto = await cuenta.propietario.post(`${RUTA_DE_RETIROS}/${retiro.cuerpo.id}/repartir`, {
    reciboIds: [reciboId],
  });
  await cuenta.propietario.post(`${RUTA_DE_PAGOS}/${reparto.cuerpo.id}/entregas`, {
    entregas: [{ reciboId, constancia: 'firma' }],
  });
  const sobrante = 300000 - netoCentavos;
  const liquidado = await supervisor.post(`${RUTA_DE_RETIROS}/${retiro.cuerpo.id}/liquidar`, {
    devuelto: ((sobrante - 50000) / 100).toFixed(2),
    faltante: '500.00',
    motivoDeFaltante: 'Billetes que no se pudieron comprobar',
    destinoDelFaltante: 'cuenta_por_cobrar_al_custodio',
    custodioTerceroId: escenario.terceroId,
  });
  expect(liquidado.estado, JSON.stringify(liquidado.cuerpo)).toBe(200);
}

/** Descuenta la deuda de Q500.00 en dos planillas de Q250.00. */
async function descontarLaDeuda() {
  const { cuenta, escenario, aprobador } = contabilidad;
  await crearDescuento(
    cuenta.propietario,
    prestamoDe(escenario, { clase: 'deuda_con_el_patrono', cuota: '250.00', montoTotal: '500.00' }),
  );
  for (let veces = 0; veces < 2; veces++) {
    const planillaId = await planillaConDias(cuenta, { escenario, semana: semana++ });
    await cuenta.propietario.post(`/api/planilla/planillas/${planillaId}/calcular`, {});
    const aprobada = await aprobador.post(`/api/planilla/planillas/${planillaId}/aprobar`, {
      motivoBajoMinimo: 'Acuerdo de la finca por temporada baja',
    });
    expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
  }
}

describe('la deuda con el patrono contra el rol donde se cargó', () => {
  it('sin enlazar el rol de deudas, el faltante y el descuento cuadran en cuentas por cobrar a empleados', async () => {
    const { cuentas, escenario } = contabilidad;

    await faltanteCobradoAlTrabajador();
    expect(await saldoDelTercero(cuentas.porCobrar, escenario.terceroId)).toBe(50_000);
    await descontarLaDeuda();

    expect(await saldoDelTercero(cuentas.porCobrar, escenario.terceroId)).toBe(0);
  });

  it('con el rol enlazado, el faltante y el descuento cuadran en préstamos y deudas, y las cuentas por cobrar no se tocan', async () => {
    const { cuentas, escenario, enlazar } = contabilidad;
    await enlazar('prestamos_y_deudas_de_empleados', null, cuentas.deudas);

    await faltanteCobradoAlTrabajador();
    expect(await saldoDelTercero(cuentas.deudas, escenario.terceroId)).toBe(50_000);
    await descontarLaDeuda();

    expect(await saldoDelTercero(cuentas.deudas, escenario.terceroId)).toBe(0);
    expect(await saldoDelTercero(cuentas.porCobrar, escenario.terceroId)).toBe(0);
  });
});
