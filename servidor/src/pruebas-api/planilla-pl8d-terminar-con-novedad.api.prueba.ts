/**
 * PL-8d, §37.18 (decisiones 1 y 2): la condonación o el reintegro registrado antes de terminar no traba la planilla ni se
 * pierde. La paga, una sola vez, la ordinaria del último día, el finiquito o la planilla de la relación nueva.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { RUTA_DE_PLANILLAS } from './planilla-planillas.soporte.js';
import { RUTA_DE_DESCUENTOS, planillaConDias } from './planilla-descuentos.soporte.js';
import { fijarVariableDePlanilla } from './planilla-pagos.soporte.js';
import {
  AVISO_PENDIENTE,
  BAJO_MINIMO,
  CONFIRMACIONES,
  RUTA_DE_TRABAJADORES,
  aprobar,
  calcular,
  calcularYAprobar,
  conPendiente,
  diaDe,
  escenarioNuevo,
  fechasDe,
  finiquito,
  ordinariaAprobada,
  pagadaUnaVez,
  pedirAprobacion,
  prepararCuenta,
  quienTermina,
  recontratar,
  terminar,
  type Contexto,
} from './planilla-pl8d-terminar.soporte.js';

const entorno = usarEntornoApi();
let contexto: Contexto;

beforeAll(async () => {
  contexto = await prepararCuenta(entorno, 'terminaconnovedad');
});

const FIN = diaDe(1, 4);
/** Último día de la semana 1: con las semanas 0 y 1 aprobadas, el finiquito ya se puede crear. */
const FIN_PAGADO = diaDe(1, 6);
const RECHAZO = 'descuentos_cambiados_despues_de_calcular';

describe.each(['condonacion', 'reintegro'] as const)('terminar con una %s pendiente', (tipo) => {
  it('fin dentro del período: avisa, la toma la ordinaria del último día y se paga una vez', async () => {
    const caso = await conPendiente(contexto, tipo);

    const { avisosDeLaTerminacion } = await terminar(contexto, caso.escenario, FIN);
    const planilla = await ordinariaAprobada(contexto, caso.escenario, 1);

    expect(avisosDeLaTerminacion).toContain(AVISO_PENDIENTE);
    expect(await fechasDe(caso.escenario.trabajadorId)).toEqual([FIN]);
    await pagadaUnaVez(caso, planilla);
    if (tipo === 'condonacion') {
      const vista = await contexto.cuenta.propietario.get(`${RUTA_DE_DESCUENTOS}/${caso.descuentoId}`);
      expect(vista.cuerpo.estado, JSON.stringify(vista.cuerpo)).toBe('terminado');
    }
  });

  it('con la planilla ya calculada: pide volver a calcular y después se aprueba', async () => {
    const caso = await conPendiente(contexto, tipo);
    const planilla = await planillaConDias(contexto.cuenta, { escenario: caso.escenario, semana: 1 });
    await calcular(contexto, planilla);

    await terminar(contexto, caso.escenario, FIN);
    const rechazada = await pedirAprobacion(contexto, planilla);
    await calcularYAprobar(contexto, planilla);

    expect(rechazada.cuerpo.error.codigo, JSON.stringify(rechazada.cuerpo)).toBe(RECHAZO);
    await pagadaUnaVez(caso, planilla);
  });

  it('con el período ya aprobado la toma el finiquito', async () => {
    const caso = await conPendiente(contexto, tipo, [0, 1]);
    await terminar(contexto, caso.escenario, FIN_PAGADO);
    const id = await finiquito(contexto, caso.escenario, { desde: FIN_PAGADO, hasta: FIN_PAGADO });
    await calcularYAprobar(contexto, id);

    expect(await fechasDe(caso.escenario.trabajadorId)).toEqual([FIN_PAGADO]);
    await pagadaUnaVez(caso, id);
  });

  it('anular la terminación con el período abierto: se queda en su fecha y se paga una vez', async () => {
    const caso = await conPendiente(contexto, tipo);
    await terminar(contexto, caso.escenario, FIN);

    await anularTerminacion(caso.escenario.trabajadorId);
    const planilla = await ordinariaAprobada(contexto, caso.escenario, 1);

    expect(await fechasDe(caso.escenario.trabajadorId)).toEqual([FIN]);
    await pagadaUnaVez(caso, planilla);
  });

  it('anular la terminación con el período ya aprobado: pasa al día siguiente y se paga una vez', async () => {
    const caso = await conPendiente(contexto, tipo, [0, 1]);
    await terminar(contexto, caso.escenario, FIN_PAGADO);

    await anularTerminacion(caso.escenario.trabajadorId);
    const planilla = await ordinariaAprobada(contexto, caso.escenario, 2);

    expect(await fechasDe(caso.escenario.trabajadorId)).toEqual([diaDe(2, 0)]);
    await pagadaUnaVez(caso, planilla);
  });

  it('recontratada con el finiquito anterior pendiente: la novedad sigue siendo de ese finiquito', async () => {
    const caso = await conPendiente(contexto, tipo, [0, 1]);
    await terminar(contexto, caso.escenario, FIN_PAGADO);

    await recontratar(contexto, caso.escenario, diaDe(2, 0));
    const id = await finiquito(contexto, caso.escenario, { desde: FIN_PAGADO, hasta: FIN_PAGADO });
    await calcularYAprobar(contexto, id);

    expect(await fechasDe(caso.escenario.trabajadorId)).toEqual([FIN_PAGADO]);
    await pagadaUnaVez(caso, id);
  });

  it('dos relaciones en el mismo finiquito: una sola línea', async () => {
    const caso = await conPendiente(contexto, tipo, [0, 1]);
    await terminar(contexto, caso.escenario, FIN_PAGADO);
    await recontratar(contexto, caso.escenario, diaDe(2, 0));
    await ordinariaAprobada(contexto, caso.escenario, 2);
    await terminar(contexto, caso.escenario, diaDe(2, 6));

    const id = await finiquito(contexto, caso.escenario, { desde: FIN_PAGADO, hasta: diaDe(2, 6) });
    await calcularYAprobar(contexto, id);

    await pagadaUnaVez(caso, id);
  });

  it('con el finiquito apagado la toma la ordinaria de la relación nueva', async () => {
    const caso = await conPendiente(contexto, tipo);
    const clave = 'planilla.finiquito.habilitado';
    await fijarVariableDePlanilla(entorno, contexto.cuenta.empresaId, { clave, valor: false });
    try {
      const { avisosDeLaTerminacion } = await terminar(contexto, caso.escenario, FIN);
      await recontratar(contexto, caso.escenario, diaDe(2, 0));
      const planilla = await ordinariaAprobada(contexto, caso.escenario, 2);

      expect(avisosDeLaTerminacion).toContain(AVISO_PENDIENTE);
      await pagadaUnaVez(caso, planilla);
    } finally {
      await fijarVariableDePlanilla(entorno, contexto.cuenta.empresaId, { clave, valor: true });
    }
  });

  it('fin en diciembre: la novedad queda en diciembre y la toma el finiquito', async () => {
    const semanaDeDiciembre = 41;
    const caso = await conPendiente(contexto, tipo, [0, semanaDeDiciembre]);
    const fin = diaDe(semanaDeDiciembre, 6);

    await terminar(contexto, caso.escenario, fin);
    const id = await finiquito(contexto, caso.escenario, { desde: fin, hasta: fin });
    await calcularYAprobar(contexto, id);

    expect(await fechasDe(caso.escenario.trabajadorId)).toEqual([fin]);
    await pagadaUnaVez(caso, id);
  });

  it('un finiquito calculado sin la novedad no se aprueba', async () => {
    const caso = await conPendiente(contexto, tipo, [0, 1]);
    await terminar(contexto, caso.escenario, FIN_PAGADO);
    const id = await finiquito(contexto, caso.escenario, { desde: FIN_PAGADO, hasta: FIN_PAGADO });
    await calcular(contexto, id);
    await sinTomar(caso.ids);

    const rechazo = await pedirAprobacion(contexto, id);
    await calcular(contexto, id);
    await aprobar(contexto, id);

    expect(rechazo.cuerpo.error.codigo, JSON.stringify(rechazo.cuerpo)).toBe(RECHAZO);
    expect(rechazo.cuerpo.error.mensaje).toContain('La condonación o el reintegro de');
    await pagadaUnaVez(caso, id);
  });
});

describe('aprobar el finiquito sin acceso al grupo', () => {
  it('no se aprueba y el error no dice de quién es ni cuánto', async () => {
    const caso = await conPendiente(contexto, 'reintegro', [0, 1]);
    await terminar(contexto, caso.escenario, FIN_PAGADO);
    const id = await finiquito(contexto, caso.escenario, { desde: FIN_PAGADO, hasta: FIN_PAGADO });
    await calcular(contexto, id);
    await sinTomar(caso.ids);
    const ajeno = await crearUsuarioConPermisos(entorno, contexto.cuenta, {
      nombres: 'Sin',
      apellidos: 'Grupos',
      permisos: ['planilla.planillas.ver', 'planilla.planillas.aprobar', 'planilla.montos.ver'],
    });
    const vista = await contexto.cuenta.propietario.get(`${RUTA_DE_TRABAJADORES}/${caso.escenario.trabajadorId}`);

    const rechazo = await ajeno.post(`${RUTA_DE_PLANILLAS}/${id}/aprobar`, BAJO_MINIMO);

    expect(rechazo.estado, JSON.stringify(rechazo.cuerpo)).toBeGreaterThanOrEqual(400);
    const texto = JSON.stringify(rechazo.cuerpo);
    expect(texto).not.toContain(vista.cuerpo.trabajador.nombreCompleto);
    expect(texto).not.toMatch(/20\.00/);
    const planilla = await contexto.cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${id}`);
    expect(planilla.cuerpo.estado).toBe('calculada');
  });
});

describe('terminar por lote', () => {
  it('avisa solo de quien tiene algo pendiente', async () => {
    const caso = await conPendiente(contexto, 'condonacion');
    const sin = await escenarioNuevo(contexto);
    const usuario = await quienTermina(contexto);

    const respuesta = await usuario.post(`${RUTA_DE_TRABAJADORES}/terminar-en-lote`, {
      ...CONFIRMACIONES,
      trabajadorIds: [caso.escenario.trabajadorId, sin.trabajadorId],
      fechaDeFin: FIN,
    });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    const avisados = (respuesta.cuerpo.avisos as { trabajadorId: string; codigo: string }[])
      .filter(({ codigo }) => codigo === AVISO_PENDIENTE)
      .map(({ trabajadorId }) => trabajadorId);
    expect(avisados).toEqual([caso.escenario.trabajadorId]);
    expect(await fechasDe(caso.escenario.trabajadorId)).toEqual([FIN]);
  });
});

async function anularTerminacion(trabajadorId: string): Promise<void> {
  const usuario = await quienTermina(contexto);
  const respuesta = await usuario.post(`${RUTA_DE_TRABAJADORES}/${trabajadorId}/anular-terminacion`, {});
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
}

/** Deja el finiquito calculado como si la novedad hubiera llegado después: sin su línea ni su marca. */
async function sinTomar(ids: string[]): Promise<void> {
  await comoPropietario('delete from planilla.lineas_de_recibo where novedad_id = any($1)', [ids]);
  await comoPropietario('update planilla.novedades set planilla_id = null where id = any($1)', [ids]);
}
