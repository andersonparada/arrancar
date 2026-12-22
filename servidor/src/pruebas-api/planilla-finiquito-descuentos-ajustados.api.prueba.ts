import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  RUTA_DE_PLANILLAS,
  crearPlanillaDeLaSemana,
  novedadDeDias,
  prepararPlanilla,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';
import { RUTA_DE_DESCUENTOS, crearDescuento } from './planilla-descuentos.soporte.js';

/**
 * PL-8f, sexta corrección (2026-12-21): lo ajustado a mano en un anticipo del finiquito se recuerda entre recálculos, el saldo
 * que sigue vigente es el del descuento menos lo aplicado y coincide con `descuentos_programados` al aprobar.
 */
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let aprobador: ClienteApi;

const FIN = '2026-03-06';
const MOTIVO = { motivoBajoMinimo: 'Acuerdo de la finca por temporada baja' };
const FUENTE = 'Acuerdo de prueba finiquito ajustado';

beforeAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = '${FUENTE}'`, []);
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: FUENTE,
  });
  if (cifra.estado !== 201) throw new Error(`Cifra: ${cifra.estado} ${JSON.stringify(cifra.cuerpo)}`);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Finiquito ajustado',
    usuario: 'propietariofiniquitoajust',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta);
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'Del ajuste',
    permisos: [
      'planilla.planillas.ver',
      'planilla.planillas.aprobar',
      'planilla.montos.ver',
      'planilla.embargos.ver',
      'planilla.grupos-de-pago.ver-todos',
      'empresas.localidades.ver-todas',
    ],
  });
  await terminarYAprobarLaOrdinaria();
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = '${FUENTE}'`, []);
});

async function terminarYAprobarLaOrdinaria(): Promise<void> {
  const terminada = await cuenta.propietario.post(`/api/planilla/trabajadores/${escenario.trabajadorId}/terminar`, {
    confirmoSinInamovilidad: true,
    fechaDeFin: FIN,
    causaDeFin: 'fin_de_plazo_u_obra',
  });
  expect(terminada.estado, JSON.stringify(terminada.cuerpo)).toBe(200);
  const planilla = await crearPlanillaDeLaSemana(cuenta, escenario, 0);
  const fechas = ['2026-03-02', '2026-03-03', '2026-03-04', '2026-03-05', '2026-03-06'];
  const novedades = fechas.map((fecha) => novedadDeDias(escenario, fecha));
  await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/novedades`, { novedades });
  await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/calcular`, {});
  const aprobada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/aprobar`, MOTIVO);
  expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
}

const aprobar = (id: string) => aprobador.post(`${RUTA_DE_PLANILLAS}/${id}/aprobar`, MOTIVO);

const anticipo = () => ({
  trabajadorId: escenario.trabajadorId,
  clase: 'anticipo',
  forma: 'cuota',
  cuota: '10.00',
  montoTotal: '5000.00',
  fechaDeInicio: '2026-03-02',
});

interface LineaDelRecibo {
  id: string;
  tipo: string;
  monto: string;
  pendienteNoDescontado: string;
  montoAjustado: string | null;
  descuentoProgramadoId: string | null;
}
interface ReciboDelFiniquito {
  id: string;
  lineas: LineaDelRecibo[];
  avisos: Array<{ codigo: string; detalle: string | null; clase?: string; causa?: string }>;
}

async function crearYCalcularFiniquito(): Promise<string> {
  const creada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/finiquito`, {
    grupoDePagoId: escenario.grupoDePagoId,
    desde: FIN,
    hasta: FIN,
  });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  const calculada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${creada.cuerpo.id}/calcular`, {});
  expect(calculada.estado, JSON.stringify(calculada.cuerpo)).toBe(200);
  return creada.cuerpo.id as string;
}

const reciboDe = async (id: string): Promise<ReciboDelFiniquito> =>
  (await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${id}/recibos`)).cuerpo[0];

async function ajustar(datos: { planillaId: string; lineaId: string; monto: string }): Promise<ReciboDelFiniquito> {
  const recibo = await reciboDe(datos.planillaId);
  const respuesta = await cuenta.propietario.patch(
    `${RUTA_DE_PLANILLAS}/${datos.planillaId}/recibos/${recibo.id}/lineas/${datos.lineaId}`,
    { monto: datos.monto, motivo: 'Prueba del ajuste del anticipo en el finiquito' },
  );
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo as ReciboDelFiniquito;
}

const delAnticipo = (recibo: ReciboDelFiniquito, id: string) =>
  recibo.lineas.find((l) => l.descuentoProgramadoId === id)!;
const avisosDe = (recibo: ReciboDelFiniquito, codigo: string) => recibo.avisos.filter((a) => a.codigo === codigo);

describe('el anticipo ajustado a mano en el finiquito recuerda lo ajustado y deja el saldo vigente bien medido', () => {
  it('ajustes seguidos conservan lo ajustado, el pendiente y los avisos; con más salario recupera hasta lo ajustado; aprobar cuadra el saldo', async () => {
    const adeudo = await crearDescuento(cuenta.propietario, anticipo());
    const id = await crearYCalcularFiniquito();
    const inicial = await reciboDe(id);
    const ingreso = inicial.lineas.find((l) => l.tipo === 'ingreso')!;
    const original = Number(delAnticipo(inicial, adeudo.id).monto);
    expect(original).toBeGreaterThan(2);

    const uno = await ajustar({ planillaId: id, lineaId: delAnticipo(inicial, adeudo.id).id, monto: '2.00' });
    expect(delAnticipo(uno, adeudo.id)).toMatchObject({
      monto: '2.00',
      montoAjustado: '2.00',
      pendienteNoDescontado: '4998.00',
    });
    expect(avisosDe(uno, 'saldo_de_deuda_sin_cubrir')).toContainEqual(
      expect.objectContaining({ clase: 'anticipo', causa: 'ajustado_por_la_empresa' }),
    );

    const dos = await ajustar({ planillaId: id, lineaId: ingreso.id, monto: '1.00' });
    expect(delAnticipo(dos, adeudo.id)).toMatchObject({
      monto: '1.00',
      montoAjustado: '2.00',
      pendienteNoDescontado: '4999.00',
    });
    expect(avisosDe(dos, 'ajuste_reducido_al_limite_legal')).toHaveLength(1);

    const tres = await ajustar({ planillaId: id, lineaId: ingreso.id, monto: '1.50' });
    expect(delAnticipo(tres, adeudo.id)).toMatchObject({
      monto: '1.50',
      montoAjustado: '2.00',
      pendienteNoDescontado: '4998.50',
    });
    expect(avisosDe(tres, 'ajuste_reducido_al_limite_legal')).toHaveLength(1);
    expect(avisosDe(tres, 'saldo_de_deuda_sin_cubrir')).toHaveLength(1);

    const cuatro = await ajustar({ planillaId: id, lineaId: ingreso.id, monto: '100.00' });
    expect(delAnticipo(cuatro, adeudo.id)).toMatchObject({ monto: '2.00', pendienteNoDescontado: '4998.00' });
    expect(avisosDe(cuatro, 'ajuste_reducido_al_limite_legal')).toHaveLength(0);
    expect(avisosDe(cuatro, 'saldo_de_deuda_sin_cubrir')[0]).toMatchObject({ causa: 'ajustado_por_la_empresa' });

    expect((await aprobar(id)).estado).toBe(200);
    const aprobado = await cuenta.propietario.get(`${RUTA_DE_DESCUENTOS}/${adeudo.id}`);
    expect(aprobado.cuerpo).toMatchObject({ descontado: '2.00', saldo: '4998.00' });
    await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${id}/anular`, { motivo: 'Cierre de la prueba del anticipo' });
    await cuenta.propietario.post(`${RUTA_DE_DESCUENTOS}/${adeudo.id}/anular`, { motivo: 'Cierre de la prueba' });
  });
});

describe('el ajuste a mano de un anticipo del finiquito (séptima revisión)', () => {
  it('por encima de lo disponible se acepta y se reduce con aviso; por encima del saldo se rechaza con 422', async () => {
    const adeudo = await crearDescuento(cuenta.propietario, anticipo());
    const id = await crearYCalcularFiniquito();
    const inicial = await reciboDe(id);
    const original = delAnticipo(inicial, adeudo.id);
    const ruta = `${RUTA_DE_PLANILLAS}/${id}/recibos/${inicial.id}/lineas/${original.id}`;

    const demasiado = await cuenta.propietario.patch(ruta, {
      monto: '6000.00',
      motivo: 'Prueba del ajuste por encima del saldo',
    });
    expect(demasiado.estado, JSON.stringify(demasiado.cuerpo)).toBe(422);
    expect(demasiado.cuerpo.error.codigo).toBe('ajuste_sobre_el_saldo');
    expect(demasiado.cuerpo.error.mensaje).toContain(
      'El ajuste (Q6,000.00) supera el saldo del descuento (Q5,000.00).',
    );

    const reducido = await ajustar({ planillaId: id, lineaId: original.id, monto: '4000.00' });

    expect(delAnticipo(reducido, adeudo.id)).toMatchObject({ monto: original.monto, montoAjustado: '4000.00' });
    expect(Number(original.monto)).toBeLessThan(4000);
    expect(avisosDe(reducido, 'ajuste_reducido_al_limite_legal')).toContainEqual(
      expect.objectContaining({ clase: 'anticipo', causa: 'sin_autorizacion_aguinaldo_bono14' }),
    );
    await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${id}/anular`, { motivo: 'Cierre de la prueba del anticipo' });
    await cuenta.propietario.post(`${RUTA_DE_DESCUENTOS}/${adeudo.id}/anular`, { motivo: 'Cierre de la prueba' });
  });
});
