/**
 * PL-COM: quien cobra solo comisión no lleva salario ni días; su comisión se anota con lo ganado y lo devuelto, y la
 * planilla le paga aparte la sexta parte del descanso y le completa el salario mínimo.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { configurar } from './planilla-cuadrillas-revision.soporte.js';
import { PERMISOS_DE_PAGOS } from './planilla-pagos.soporte.js';
import { RUTA_DE_CONTINGENCIA } from './planilla-reportes-contingencia.soporte.js';
import {
  prepararPlanilla,
  RUTA_DE_NOVEDADES,
  RUTA_DE_PLANILLAS,
  semana,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';
import { altaDeTrabajador, datosDePuesto, nuevaPersona } from './planilla-trabajadores.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let vendedor: EscenarioDePlanilla;
let comisionId: string;

const SIN_SALARIO = { tipoDePago: 'comision', salarioBase: null, unidadDelSalario: null };

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Comisiones',
    usuario: 'duenocomisiones',
    modulos: ['terceros', 'planilla'],
  });
  const puesto = await cuenta.propietario.post('/api/planilla/puestos', datosDePuesto(1, SIN_SALARIO));
  expect(puesto.estado, JSON.stringify(puesto.cuerpo)).toBe(201);
  vendedor = await prepararPlanilla(cuenta, { condicion: { puestoId: puesto.cuerpo.id } });
  const conceptos = (await cuenta.propietario.get('/api/planilla/conceptos')).cuerpo as Array<{
    id: string;
    codigo: string;
  }>;
  comisionId = conceptos.find(({ codigo }) => codigo === 'COMISION')!.id;
});

const anotar = (novedad: object, trabajadorId = vendedor.trabajadorId) =>
  cuenta.propietario.post(`${RUTA_DE_NOVEDADES}/campo`, {
    novedades: [{ trabajadorId, fecha: '2026-03-06', ...novedad }],
  });

const comision = (devoluciones: string, netaPorContrato = true) => ({
  clase: 'monto',
  conceptoId: comisionId,
  comision: { bruta: '1000', devoluciones, netaPorContrato, ganadaEn: '2026-03', por: 'venta' },
});

describe('quien cobra solo comisión (PL-COM-a)', () => {
  it('no lleva salario base en el puesto ni días en las novedades', async () => {
    const conSalario = await cuenta.propietario.post(
      '/api/planilla/puestos',
      datosDePuesto(2, { ...SIN_SALARIO, salarioBase: '100', unidadDelSalario: 'dia' }),
    );
    const dia = await anotar({ clase: 'dias', conceptoId: vendedor.conceptos.jornal, cantidad: '1' });

    expect(conSalario.estado).toBe(400);
    expect(dia.cuerpo.error?.codigo).toBe('dias_no_aplican_a_solo_comision');
  });

  it('no resta devoluciones sin la marca del contrato', async () => {
    const respuesta = await anotar(comision('100', false));

    expect(respuesta.estado).toBe(400);
    expect(respuesta.cuerpo.error?.codigo).toBe('novedad_invalida');
  });

  it('paga la comisión neta, su sexta parte en línea propia y el complemento al mínimo', async () => {
    const anotada = await anotar(comision('400'));
    expect(anotada.estado, JSON.stringify(anotada.cuerpo)).toBeLessThan(300);
    const planilla = await cuenta.propietario.post(RUTA_DE_PLANILLAS, {
      grupoDePagoId: vendedor.grupoDePagoId,
      ...semana(0),
    });
    const calculo = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.cuerpo.id}/calcular`, {});
    expect(calculo.estado, JSON.stringify(calculo.cuerpo)).toBe(200);

    const lineas = await comoPropietario<{ clave: string; monto: number }>(
      `select c.clave_de_sistema as clave, round(l.monto * 100)::int as monto
         from planilla.lineas_de_recibo l join planilla.recibos r on r.id = l.recibo_id
         join planilla.conceptos c on c.id = l.concepto_id where r.planilla_id = $1`,
      [planilla.cuerpo.id],
    );
    const de = (clave: string) => lineas.find((linea) => linea.clave === clave)?.monto ?? 0;

    expect(de('comision')).toBe(60_000);
    expect(de('septimo_de_comision')).toBe(10_000);
    expect(de('septimo_dia')).toBe(0);
    expect(de('complemento_de_comision')).toBeGreaterThan(0);
  });
});

describe('sueldo por mes con comisión y la opción apagada (PL-COM-b)', () => {
  it('la contingencia laboral lista la sexta parte que no se pagó, con su monto', async () => {
    await configurar({ entorno, cuenta }, 'planilla.septimo.comision_con_sueldo', false);
    const mensual = { tipoDePago: 'sueldo', salarioBase: '5000', unidadDelSalario: 'mes' };
    const puesto = await cuenta.propietario.post('/api/planilla/puestos', datosDePuesto(3, mensual));
    const persona = await prepararPlanilla(cuenta, { condicion: { puestoId: puesto.cuerpo.id } });
    await anotar(comision('0'), persona.trabajadorId);
    const planilla = await cuenta.propietario.post(RUTA_DE_PLANILLAS, {
      grupoDePagoId: persona.grupoDePagoId,
      ...semana(0),
    });
    const calculo = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.cuerpo.id}/calcular`, {});
    expect(calculo.estado, JSON.stringify([planilla.cuerpo, calculo.cuerpo])).toBe(200);
    const aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Aprobador',
      apellidos: 'Comisiones',
      permisos: [...PERMISOS_DE_PAGOS, 'planilla.planillas.aprobar', 'planilla.montos.ver'],
    });
    const aprobada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${planilla.cuerpo.id}/aprobar`, {
      motivoBajoMinimo: 'Acuerdo de prueba',
    });
    expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);

    const reporte = await cuenta.propietario.get(`${RUTA_DE_CONTINGENCIA}?desde=2026-01-01&hasta=2026-03-31`);

    expect(reporte.estado, JSON.stringify(reporte.cuerpo)).toBe(200);
    expect(JSON.stringify(reporte.cuerpo)).toMatch(/comision_sin_descanso/);
    expect(JSON.stringify(reporte.cuerpo)).toContain('166.67');
  });
});

const lineasDe = (planillaId: string) =>
  comoPropietario<{ clave: string; monto: number }>(
    `select c.clave_de_sistema as clave, round(l.monto * 100)::int as monto
       from planilla.lineas_de_recibo l join planilla.recibos r on r.id = l.recibo_id
       join planilla.conceptos c on c.id = l.concepto_id where r.planilla_id = $1`,
    [planillaId],
  );

describe('asueto de la comisión con sueldo mensual (PL-COM-c)', () => {
  const CLAVE = 'planilla.asueto.comision_con_sueldo';

  it('de fábrica solo avisa; encendido, con su motivo, lo paga en línea propia', async () => {
    await configurar({ entorno, cuenta }, 'planilla.septimo.comision_con_sueldo', true);
    const mensual = { tipoDePago: 'sueldo', salarioBase: '5000', unidadDelSalario: 'mes' };
    const puesto = await cuenta.propietario.post('/api/planilla/puestos', datosDePuesto(4, mensual));
    const persona = await prepararPlanilla(cuenta, { condicion: { puestoId: puesto.cuerpo.id } });
    // Semana Santa de 2026: tres asuetos (jueves a sábado) y tres días trabajados.
    await anotar({ ...comision('400'), fecha: '2026-04-01' }, persona.trabajadorId);
    const planilla = await cuenta.propietario.post(RUTA_DE_PLANILLAS, {
      grupoDePagoId: persona.grupoDePagoId,
      ...semana(4),
    });
    const calcular = () => cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.cuerpo.id}/calcular`, {});
    const antes = await calcular();
    expect(antes.estado, JSON.stringify([planilla.cuerpo, antes.cuerpo])).toBe(200);
    const sinPago = await lineasDe(planilla.cuerpo.id);
    const sinMotivo = await entorno.soporte.put(`/api/configuracion/${CLAVE}`, { nivel: 'empresa', valor: true });
    await configurar({ entorno, cuenta }, CLAVE, true);
    expect((await calcular()).estado).toBe(200);
    const conPago = await lineasDe(planilla.cuerpo.id);
    // Se ganó en marzo y se paga en una semana de abril: el mes llega al cálculo y el recibo pide revisarlo.
    const avisos = await comoPropietario<{ avisos: unknown }>(
      `select avisos from planilla.recibos where planilla_id = $1`,
      [planilla.cuerpo.id],
    );
    expect(JSON.stringify(avisos)).toContain('comision_asueto_por_periodo');
    const de = (clave: string) => conPago.filter((linea) => linea.clave === clave).map(({ monto }) => monto);

    expect(sinPago.map(({ clave }) => clave)).not.toContain('asueto_de_comision');
    expect(sinMotivo.estado).toBe(400);
    expect(de('asueto_de_comision')).toEqual([20_000, 20_000, 20_000]);
    expect(de('septimo_de_comision').sort()).toEqual([10_000, 10_000]);
  });
});

const conAntiguedadDesde2025 = (trabajadorId: string) =>
  comoPropietario(
    `update planilla.relaciones_laborales set fecha_de_inicio = '2025-06-02', antiguedad_desde = '2025-06-02'
      where trabajador_id = $1`,
    [trabajadorId],
  );

/** Quien cobra solo comisión, con antigüedad desde 2025, y quien aprueba sus planillas. */
async function vendedorAntiguo(correlativo: number, nombres: string) {
  const puesto = await cuenta.propietario.post('/api/planilla/puestos', datosDePuesto(correlativo, SIN_SALARIO));
  expect(puesto.estado, JSON.stringify(puesto.cuerpo)).toBe(201);
  const persona = await prepararPlanilla(cuenta, { condicion: { puestoId: puesto.cuerpo.id } });
  await conAntiguedadDesde2025(persona.trabajadorId);
  const aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres,
    apellidos: 'Comisiones',
    permisos: [...PERMISOS_DE_PAGOS, 'planilla.planillas.aprobar', 'planilla.montos.ver'],
  });
  const calcularYAprobar = async (planillaId: string, motivos: object) => {
    const calculo = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});
    expect(calculo.estado, JSON.stringify(calculo.cuerpo)).toBe(200);
    return aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, motivos);
  };
  return { puestoId: puesto.cuerpo.id as string, persona, aprobador, calcularYAprobar };
}

/**
 * Entra al grupo cuando su ordinaria de la semana ya está aprobada: el sistema no tiene ningún recibo suyo y su
 * finiquito no espera salarios pendientes.
 */
async function sinNingunRecibo(grupo: EscenarioDePlanilla, puestoId: string): Promise<EscenarioDePlanilla> {
  const alta = await cuenta.propietario.post(
    '/api/planilla/trabajadores',
    altaDeTrabajador(grupo, { trabajador: { terceroId: await nuevaPersona(cuenta) }, condicion: { puestoId } }),
  );
  expect(alta.estado, JSON.stringify(alta.cuerpo)).toBe(201);
  await conAntiguedadDesde2025(alta.cuerpo.trabajador.id);
  return { ...grupo, trabajadorId: alta.cuerpo.trabajador.id };
}

/** Renuncia el 6 de marzo, con una comisión anotada ese día, y arma su planilla de finiquito. */
async function finiquitoConComision({ trabajadorId, grupoDePagoId }: EscenarioDePlanilla) {
  await cuenta.propietario.post(`/api/planilla/trabajadores/${trabajadorId}/terminar`, {
    confirmoSinInamovilidad: true,
    confirmoRenunciaEscritaYVoluntaria: true,
    fechaDeFin: '2026-03-06',
    causaDeFin: 'renuncia',
  });
  await anotar(comision('400'), trabajadorId);
  return cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/finiquito`, {
    grupoDePagoId,
    desde: '2026-03-06',
    hasta: '2026-03-06',
  });
}

describe('el finiquito de quien gana comisión (DET-5B)', () => {
  it('suma la sexta parte de la comisión anotada y, sin la historia completa, pide un motivo para aprobar', async () => {
    const { persona, aprobador, calcularYAprobar } = await vendedorAntiguo(91, 'Revisora');
    const motivos = { motivoBajoMinimo: 'Acuerdo de prueba' };
    // El sistema solo tiene la semana de marzo: la historia de sus comisiones está incompleta.
    await anotar(comision('0'), persona.trabajadorId);
    const ordinaria = await cuenta.propietario.post(RUTA_DE_PLANILLAS, {
      grupoDePagoId: persona.grupoDePagoId,
      ...semana(0),
    });
    const pagada = await calcularYAprobar(ordinaria.cuerpo.id, motivos);
    expect(pagada.estado, JSON.stringify(pagada.cuerpo)).toBe(200);
    const finiquito = await finiquitoConComision(persona);

    const sinMotivo = await calcularYAprobar(finiquito.cuerpo.id, motivos);

    expect(sinMotivo.cuerpo.error?.codigo, JSON.stringify(sinMotivo.cuerpo)).toBe('motivo_de_comision_requerido');
    const lineas = await comoPropietario<{ clave: string; monto: number }>(
      `select c.clave_de_sistema as clave, round(l.monto * 100)::int as monto
         from planilla.lineas_de_recibo l join planilla.recibos r on r.id = l.recibo_id
         join planilla.conceptos c on c.id = l.concepto_id where r.planilla_id = $1`,
      [finiquito.cuerpo.id],
    );
    expect(lineas).toEqual(
      expect.arrayContaining([
        { clave: 'comision', monto: 60_000 },
        { clave: 'septimo_de_comision', monto: 10_000 },
      ]),
    );
    const aprobada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${finiquito.cuerpo.id}/aprobar`, {
      ...motivos,
      motivoComision: 'La persona entró hace poco al sistema',
    });
    expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
    const [auditada] = await comoPropietario<{ motivo: string }>(
      `select anterior->>'motivo' as motivo from core.auditoria
        where registro_id = $1 and accion = 'confirmar' and anterior ? 'comisionConHistoriaIncompleta'`,
      [finiquito.cuerpo.id],
    );
    expect(auditada?.motivo).toBe('La persona entró hace poco al sistema');
  });

  it('de solo comisión y sin historia no se aprueba, ni con motivo y con una comisión anotada', async () => {
    const { puestoId, persona: colega, calcularYAprobar } = await vendedorAntiguo(92, 'Contralora');
    await anotar(comision('0'), colega.trabajadorId);
    const ordinaria = await cuenta.propietario.post(RUTA_DE_PLANILLAS, {
      grupoDePagoId: colega.grupoDePagoId,
      ...semana(0),
    });
    const pagada = await calcularYAprobar(ordinaria.cuerpo.id, { motivoBajoMinimo: 'Acuerdo de prueba' });
    expect(pagada.estado, JSON.stringify(pagada.cuerpo)).toBe(200);
    const finiquito = await finiquitoConComision(await sinNingunRecibo(colega, puestoId));

    const rechazado = await calcularYAprobar(finiquito.cuerpo.id, {
      motivoBajoMinimo: 'Acuerdo de prueba',
      motivoComision: 'La persona entró hace poco al sistema',
    });

    expect(rechazado.cuerpo.error?.codigo, JSON.stringify(rechazado.cuerpo)).toBe('sin_promedio_de_comision');
    expect(rechazado.cuerpo.error?.mensaje).toContain('aprobar antes su planilla ordinaria');
  });
});
