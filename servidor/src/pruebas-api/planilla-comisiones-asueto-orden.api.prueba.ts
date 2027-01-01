/**
 * PL-COM-d: el asueto de la comisión por semana no se pierde por el orden en que se calculan y aprueban las planillas.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { PERMISOS_DE_PAGOS } from './planilla-pagos.soporte.js';
import {
  prepararPlanilla,
  RUTA_DE_NOVEDADES,
  RUTA_DE_PLANILLAS,
  semana,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';
import { RUTA_DE_CONTINGENCIA } from './planilla-reportes-contingencia.soporte.js';
import { datosDePuesto } from './planilla-trabajadores.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const MOTIVOS = { motivoBajoMinimo: 'Acuerdo de prueba' };
const SIN_SALARIO = { tipoDePago: 'comision', salarioBase: null, unidadDelSalario: null };

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let aprobador: Awaited<ReturnType<typeof crearUsuarioConPermisos>>;
let vendedor: EscenarioDePlanilla;
let comisionId: string;

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Asueto por semana',
    usuario: 'duenoorden',
    modulos: ['terceros', 'planilla'],
  });
  const puesto = await cuenta.propietario.post('/api/planilla/puestos', datosDePuesto(1, SIN_SALARIO));
  vendedor = await prepararPlanilla(cuenta, { condicion: { puestoId: puesto.cuerpo.id } });
  const conceptos = (await cuenta.propietario.get('/api/planilla/conceptos')).cuerpo as Array<{
    id: string;
    codigo: string;
  }>;
  comisionId = conceptos.find(({ codigo }) => codigo === 'COMISION')!.id;
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobadora',
    apellidos: 'Orden',
    permisos: [...PERMISOS_DE_PAGOS, 'planilla.planillas.aprobar', 'planilla.montos.ver'],
  });
});

/** Anota la comisión de la semana `n` y crea y calcula su planilla. */
async function calculadaConComision(n: number, bruta: string): Promise<string> {
  const { desde, hasta } = semana(n);
  const comision = { bruta, devoluciones: '0', netaPorContrato: false, ganadaDesde: desde, ganadaHasta: hasta };
  const novedad = { trabajadorId: vendedor.trabajadorId, fecha: hasta, clase: 'monto', conceptoId: comisionId };
  const anotada = await cuenta.propietario.post(`${RUTA_DE_NOVEDADES}/campo`, {
    novedades: [{ ...novedad, comision: { ...comision, por: 'venta' } }],
  });
  expect(anotada.estado, JSON.stringify(anotada.cuerpo)).toBeLessThan(300);
  const planilla = await cuenta.propietario.post(RUTA_DE_PLANILLAS, {
    grupoDePagoId: vendedor.grupoDePagoId,
    desde,
    hasta,
  });
  expect(planilla.estado, JSON.stringify(planilla.cuerpo)).toBe(201);
  await calcular(planilla.cuerpo.id);
  return planilla.cuerpo.id;
}

const calcular = async (planillaId: string): Promise<void> => {
  const calculo = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});
  expect(calculo.estado, JSON.stringify(calculo.cuerpo)).toBe(200);
};

const aprobar = (planillaId: string) => aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, MOTIVOS);

const asuetosDe = async (planillaId: string): Promise<number[]> => {
  const filas = await comoPropietario<{ monto: number }>(
    `select round(l.monto * 100)::int as monto
       from planilla.lineas_de_recibo l join planilla.recibos r on r.id = l.recibo_id
       join planilla.conceptos c on c.id = l.concepto_id
      where r.planilla_id = $1 and c.clave_de_sistema = 'asueto_de_comision'`,
    [planillaId],
  );
  return filas.map(({ monto }) => monto);
};

const sinAsueto = async (): Promise<boolean> => {
  const reporte = await cuenta.propietario.get(`${RUTA_DE_CONTINGENCIA}?desde=2026-09-01&hasta=2026-09-30`);
  expect(reporte.estado, JSON.stringify(reporte.cuerpo)).toBe(200);
  return JSON.stringify(reporte.cuerpo).includes('comision_sin_asueto');
};

describe('el asueto de la comisión por semana y el orden de las planillas (PL-COM-d)', () => {
  it('la del asueto, calculada antes de aprobar la anterior, no se aprueba sin recalcular', async () => {
    // El 29 de junio de 2026 es asueto: semana 17; la 16 es la anterior, de 6 días.
    const anterior = await calculadaConComision(16, '900');
    const delAsueto = await calculadaConComision(17, '500');
    const sinCalcular = await asuetosDe(delAsueto);
    expect((await aprobar(anterior)).estado).toBe(200);

    const rechazada = await aprobar(delAsueto);
    await calcular(delAsueto);

    expect(sinCalcular).toEqual([]);
    expect(rechazada.cuerpo.error?.codigo, JSON.stringify(rechazada.cuerpo)).toBe('asueto_de_comision_por_recalcular');
    expect(await asuetosDe(delAsueto)).toEqual([15_000]);
    expect((await aprobar(delAsueto)).estado).toBe(200);
  });

  it('si la del asueto se aprueba primero, la anterior lo paga al recalcular y sale de la contingencia', async () => {
    // El 15 de septiembre de 2026 es asueto: semana 28; la 27 es la anterior.
    const anterior = await calculadaConComision(27, '900');
    const delAsueto = await calculadaConComision(28, '500');
    const aprobada = await aprobar(delAsueto);
    expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
    const antes = await sinAsueto();

    const rechazada = await aprobar(anterior);
    await calcular(anterior);
    const despues = await aprobar(anterior);

    expect(rechazada.cuerpo.error?.codigo, JSON.stringify(rechazada.cuerpo)).toBe('asueto_de_comision_por_recalcular');
    expect(await asuetosDe(anterior)).toEqual([15_000]);
    expect(despues.estado, JSON.stringify(despues.cuerpo)).toBe(200);
    expect([antes, await sinAsueto()]).toEqual([true, false]);
  });
});

/** Un grupo quincenal con su vendedor de solo comisión. */
async function vendedorQuincenal(): Promise<{ trabajadorId: string; grupoDePagoId: string }> {
  const grupo = await cuenta.propietario.post('/api/planilla/grupos-de-pago', {
    codigo: 'QUI-COM',
    nombre: 'Quincenal comisiones',
    periodicidad: 'quincenal',
    fechaAncla: '2026-01-05',
    localidadId: null,
    activo: true,
  });
  const puesto = await cuenta.propietario.post(
    '/api/planilla/puestos',
    datosDePuesto(2, { ...SIN_SALARIO, periodicidad: 'quincenal' }),
  );
  const condicion = { puestoId: puesto.cuerpo.id, grupoDePagoId: grupo.cuerpo.id };
  const { trabajadorId } = await prepararPlanilla(cuenta, { condicion });
  return { trabajadorId, grupoDePagoId: grupo.cuerpo.id };
}

describe('la comisión de todo el mes pagada en dos quincenas (PL-COM-d)', () => {
  it('la segunda, calculada antes de aprobar la primera, se recalcula y suma las dos', async () => {
    const quincenal = await vendedorQuincenal();
    const calculadaDe = async (desde: string, hasta: string, bruta: string): Promise<string> => {
      const ganada = { ganadaDesde: '2026-06-01', ganadaHasta: '2026-06-30', por: 'venta' };
      const comision = { bruta, devoluciones: '0', netaPorContrato: false, ...ganada };
      const novedad = { trabajadorId: quincenal.trabajadorId, fecha: hasta, clase: 'monto', conceptoId: comisionId };
      await cuenta.propietario.post(`${RUTA_DE_NOVEDADES}/campo`, { novedades: [{ ...novedad, comision }] });
      const { grupoDePagoId } = quincenal;
      const planilla = await cuenta.propietario.post(RUTA_DE_PLANILLAS, { grupoDePagoId, desde, hasta });
      await calcular(planilla.cuerpo.id);
      return planilla.cuerpo.id;
    };
    const primera = await calculadaDe('2026-06-01', '2026-06-15', '1000');
    const segunda = await calculadaDe('2026-06-16', '2026-06-30', '2000');
    const sola = await asuetosDe(segunda);
    expect((await aprobar(primera)).estado).toBe(200);

    const rechazada = await aprobar(segunda);
    await calcular(segunda);

    // Junio de 2026: 26 laborables menos el asueto del 29.
    expect(sola).toEqual([8_000]);
    expect(rechazada.cuerpo.error?.codigo, JSON.stringify(rechazada.cuerpo)).toBe('asueto_de_comision_por_recalcular');
    expect(await asuetosDe(segunda)).toEqual([12_000]);
    expect((await aprobar(segunda)).estado).toBe(200);
  });
});
