/**
 * PL-COM-d: el asueto de la comisión sale de los días en que se ganó, aunque se pague después, con lo guardado en la base:
 * el mes anotado, los recibos aprobados y lo ya pagado por cada fecha.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { configurar } from './planilla-cuadrillas-revision.soporte.js';
import { PERMISOS_DE_PAGOS } from './planilla-pagos.soporte.js';
import { prepararPlanilla, RUTA_DE_NOVEDADES, RUTA_DE_PLANILLAS } from './planilla-planillas.soporte.js';
import { datosDePuesto } from './planilla-trabajadores.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const CLAVE = 'planilla.asueto.comision_con_sueldo';
const MOTIVOS = { motivoBajoMinimo: 'Acuerdo de prueba' };
const ABRIL = '2026-04';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let aprobador: Awaited<ReturnType<typeof crearUsuarioConPermisos>>;
let trabajadorId: string;
let grupoDePagoId: string;
let comisionId: string;

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Asueto de comisión',
    usuario: 'duenoasueto',
    modulos: ['terceros', 'planilla'],
  });
  const grupo = await cuenta.propietario.post('/api/planilla/grupos-de-pago', {
    codigo: 'MEN-COM',
    nombre: 'Mensual comisiones',
    periodicidad: 'mensual',
    fechaAncla: '2026-01-05',
    localidadId: null,
    activo: true,
  });
  grupoDePagoId = grupo.cuerpo.id;
  const mensual = { tipoDePago: 'sueldo', salarioBase: '5000', unidadDelSalario: 'mes', periodicidad: 'mensual' };
  const puesto = await cuenta.propietario.post('/api/planilla/puestos', datosDePuesto(1, mensual));
  ({ trabajadorId } = await prepararPlanilla(cuenta, { condicion: { puestoId: puesto.cuerpo.id, grupoDePagoId } }));
  const conceptos = (await cuenta.propietario.get('/api/planilla/conceptos')).cuerpo as Array<{
    id: string;
    codigo: string;
  }>;
  comisionId = conceptos.find(({ codigo }) => codigo === 'COMISION')!.id;
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobadora',
    apellidos: 'Asuetos',
    permisos: [...PERMISOS_DE_PAGOS, 'planilla.planillas.aprobar', 'planilla.montos.ver'],
  });
});

async function anotarComisionDeAbril(fecha: string, bruta: string): Promise<void> {
  const comision = { bruta, devoluciones: '0', netaPorContrato: false, ganadaEn: ABRIL, por: 'venta' };
  const respuesta = await cuenta.propietario.post(`${RUTA_DE_NOVEDADES}/campo`, {
    novedades: [{ trabajadorId, fecha, clase: 'monto', conceptoId: comisionId, comision }],
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);
}

async function planillaDe(desde: string, hasta: string): Promise<string> {
  const planilla = await cuenta.propietario.post(RUTA_DE_PLANILLAS, { grupoDePagoId, desde, hasta });
  expect(planilla.estado, JSON.stringify(planilla.cuerpo)).toBe(201);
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
      where r.planilla_id = $1 and c.clave_de_sistema = 'asueto_de_comision' order by l.fecha_del_asueto`,
    [planillaId],
  );
  return filas.map(({ monto }) => monto);
};

describe('el asueto de la comisión en una planilla mensual (PL-COM-d)', () => {
  let mayo: string;
  let junio: string;

  it('la comisión ganada en abril y pagada en mayo paga los asuetos de abril; el mes llega de la base', async () => {
    const sinMotivo = await entorno.soporte.put(`/api/configuracion/${CLAVE}`, { nivel: 'empresa', valor: true });
    await configurar({ entorno, cuenta }, CLAVE, true);
    await anotarComisionDeAbril('2026-05-15', '2300');
    mayo = await planillaDe('2026-05-01', '2026-05-31');

    await calcular(mayo);

    expect(sinMotivo.estado).toBe(400);
    // Abril de 2026: 26 laborables menos los tres asuetos de Semana Santa, 23 días.
    expect(await asuetosDe(mayo)).toEqual([10_000, 10_000, 10_000]);
  });

  it('no aprueba la que calculó antes de que otra pagara el mismo asueto; al recalcular paga solo lo que falta', async () => {
    await anotarComisionDeAbril('2026-06-10', '230');
    junio = await planillaDe('2026-06-01', '2026-06-30');
    await calcular(junio);
    const aprobada = await aprobar(mayo);
    expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);

    const repetida = await aprobar(junio);
    await calcular(junio);

    expect(repetida.cuerpo.error?.codigo, JSON.stringify(repetida.cuerpo)).toBe('asueto_de_comision_por_recalcular');
    // Con las dos comisiones, Q110.00 por asueto; mayo ya pagó Q100.00.
    expect(await asuetosDe(junio)).toEqual([1_000, 1_000, 1_000]);
    expect((await aprobar(junio)).estado).toBe(200);
  });
});
