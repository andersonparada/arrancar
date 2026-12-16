/**
 * Un embargo fijado a mano cuenta en los topes y no se aprueba por encima de ellos (`docs/modulos/diseno-planilla.md`
 * §31.1.1): el valor se conserva sin recortarlo, el recibo avisa y aprobar responde `embargo_fijado_sobre_el_tope`
 * hasta que se corrige la línea.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  PERMISOS_BASE_DE_DESCUENTOS,
  crearDescuento,
  embargoDe,
  planillaConDias,
} from './planilla-descuentos.soporte.js';
import { RUTA_DE_PLANILLAS, prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let aprobador: ClienteApi;

beforeAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba'`, []);
  const alta = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: 'Acuerdo de prueba',
  });
  if (alta.estado !== 201) throw new Error(`Cifra: ${alta.estado} ${JSON.stringify(alta.cuerpo)}`);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Embargos fijados',
    usuario: 'propietarioembargosfijados',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta, { jornalDelPuesto: '300' });
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'De fijados',
    permisos: [...PERMISOS_BASE_DE_DESCUENTOS, 'planilla.montos.ver', 'planilla.planillas.aprobar'],
  });
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba'`, []);
});

interface Linea {
  id: string;
  monto: string;
  origen: string;
  descuentoProgramadoId: string | null;
}
interface Recibo {
  id: string;
  avisos: Array<{ codigo: string; detalle: string | null }>;
  lineas: Linea[];
}

const recibosDe = async (planillaId: string) =>
  (await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${planillaId}/recibos`)).cuerpo as Recibo[];

const aprobar = (planillaId: string) =>
  aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, {
    motivoBajoMinimo: 'Acuerdo de la finca por temporada',
  });

async function fijar(datos: { planillaId: string; descuentoId: string; monto: string }) {
  const [recibo] = await recibosDe(datos.planillaId);
  const linea = recibo!.lineas.find(({ descuentoProgramadoId }) => descuentoProgramadoId === datos.descuentoId)!;
  const ruta = `${RUTA_DE_PLANILLAS}/${datos.planillaId}/recibos/${recibo!.id}/lineas/${linea.id}`;
  const respuesta = await cuenta.propietario.patch(ruta, {
    monto: datos.monto,
    motivo: 'Orden del juzgado por escrito',
  });
  if (respuesta.estado !== 200) throw new Error(`Ajuste: ${respuesta.estado} ${JSON.stringify(respuesta.cuerpo)}`);
  return (await recibosDe(datos.planillaId))[0]!;
}

describe('embargo fijado a mano por encima del tope', () => {
  it('se conserva, avisa en el recibo, impide aprobar y se aprueba al corregir la línea', async () => {
    const embargo = await crearDescuento(cuenta.propietario, embargoDe(escenario, { cuota: '100.00' }));
    const planillaId = await planillaConDias(cuenta, { escenario, semana: 0 });
    await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});

    const excedido = await fijar({ planillaId, descuentoId: embargo.id, monto: '900.00' });

    const linea = excedido.lineas.find(({ descuentoProgramadoId }) => descuentoProgramadoId === embargo.id)!;
    expect(linea).toMatchObject({ monto: '900.00', origen: 'ajuste_manual' });
    const codigos = excedido.avisos.map(({ codigo }) => codigo);
    expect(codigos).toEqual(expect.arrayContaining(['embargo_excede_limite', 'embargo_fijado_excede_limite']));
    const bloqueada = await aprobar(planillaId);
    expect(bloqueada.estado).toBe(422);
    expect(bloqueada.cuerpo.error.codigo).toBe('embargo_fijado_sobre_el_tope');

    const corregido = await fijar({ planillaId, descuentoId: embargo.id, monto: '100.00' });

    expect(corregido.avisos.map(({ codigo }) => codigo)).not.toContain('embargo_fijado_excede_limite');
    const aprobada = await aprobar(planillaId);
    expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
  });
});
