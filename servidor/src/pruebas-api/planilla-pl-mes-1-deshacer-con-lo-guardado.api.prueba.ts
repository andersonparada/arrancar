/** PL-MES-1: deshacer la entrega de lo que se pagó del dinero guardado de las ventas. */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { nitValido } from './soporte/escenario-de-documentos.js';
import {
  contado,
  guardadoAl,
  prepararGuardado,
  type EscenarioDeGuardado,
} from './soporte/escenario-de-dinero-guardado.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { PERMISOS_DE_PAGOS, RUTA_DE_PAGOS, fijarVariableDePlanilla } from './planilla-pagos.soporte.js';
import {
  RUTA_DE_PLANILLAS,
  crearPlanillaDeLaSemana,
  novedadDeDias,
  prepararPlanilla,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';
import { altaDeTrabajador, nuevaPersona } from './planilla-trabajadores.soporte.js';
import { P } from './ventas-y-cobros.soporte.js';

const HOY = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guatemala' }).format(new Date());
const entorno = usarEntornoApi();
let e: EscenarioDeGuardado;
let planilla: EscenarioDePlanilla;
let segunda: string;

const ok = (respuesta: { estado: number; cuerpo: unknown }) =>
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);
const centavos = (texto: string) => Math.round(Number(texto) * 100);
const efectivo = async () => centavos((await guardadoAl(e, HOY)).efectivo);

beforeAll(async () => {
  e = await prepararGuardado(entorno, {
    nombre: 'DeshacerGuardado',
    modulos: ['terceros', 'cuentas-por-cobrar', 'planilla', 'bancos'],
    desde: HOY,
  });
  planilla = await prepararPlanilla(e.cuenta);
  const terceroId = await nuevaPersona(e.cuenta, { nit: nitValido('7700002') });
  const alta = await e.dueno.post('/api/planilla/trabajadores', altaDeTrabajador({ ...planilla, terceroId }));
  ok(alta);
  segunda = alta.cuerpo.trabajador.id as string;
  await comoPropietario(
    `insert into core.usuario_permisos (cuenta_id, usuario_id, permiso)
     select (select cuenta_id from core.empresas where id = $1), $2, unnest($3::text[]) on conflict do nothing`,
    [e.cuenta.empresaId, e.autoriza.id, [...PERMISOS_DE_PAGOS, 'planilla.montos.ver', 'planilla.planillas.aprobar']],
  );
  await fijarVariableDePlanilla(entorno, e.cuenta.empresaId, {
    clave: 'planilla.anticipos.separacion_de_funciones',
    valor: 'avisar',
  });
  await contado(e, 3000);
});

async function reciboDeDosPersonas() {
  const creada = await crearPlanillaDeLaSemana(e.cuenta, planilla, 0);
  const novedades = [planilla.trabajadorId, segunda].map((trabajadorId) => ({
    ...novedadDeDias(planilla, '2026-03-02'),
    trabajadorId,
  }));
  ok(await e.dueno.post(`${RUTA_DE_PLANILLAS}/${creada.id}/novedades`, { novedades }));
  ok(await e.dueno.post(`${RUTA_DE_PLANILLAS}/${creada.id}/calcular`, {}));
  const motivo = { motivoBajoMinimo: 'Acuerdo de la finca por temporada baja' };
  ok(await e.autoriza.cliente.post(`${RUTA_DE_PLANILLAS}/${creada.id}/aprobar`, motivo));
  return (await e.dueno.get(`${RUTA_DE_PLANILLAS}/${creada.id}/recibos`)).cuerpo as Array<{ id: string; neto: string }>;
}

describe('deshacer la entrega de lo pagado del dinero guardado', () => {
  it('la parte de quien no recibió vuelve al dinero guardado y la salida queda por lo demás', async () => {
    const antes = await efectivo();
    const recibos = await reciboDeDosPersonas();
    const pago = await e.dueno.post(`${RUTA_DE_PAGOS}/sin-banco`, {
      recibos: recibos.map(({ id }) => ({ reciboId: id, constancia: 'firma' })),
      pagador: 'Caja de la finca',
      delDineroGuardado: true,
    });
    ok(pago);

    ok(
      await e.dueno.post(`${RUTA_DE_PAGOS}/${pago.cuerpo.id}/entregas/deshacer`, {
        reciboId: recibos[0]!.id,
        motivo: 'La persona no llegó a recibirlo',
      }),
    );

    expect(await efectivo()).toBe(antes - centavos(recibos[1]!.neto));
    const filas = (await e.dueno.get(`/api/${P}/salidas-de-valores`)).cuerpo.filas as Array<Record<string, unknown>>;
    expect(filas.filter((s) => s.estado === 'vigente')).toHaveLength(1);
  });
});
