import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { configurar } from './planilla-cuadrillas-revision.soporte.js';
import * as dias from './planilla-dias.soporte.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { RUTA_DE_NOVEDADES, RUTA_DE_PLANILLAS, crearPlanillaDeLaSemana } from './planilla-planillas.soporte.js';

/** PL-DIA-12: las faltas por clasificar y los reportes «Trabajo por día» y «Quién necesitó complemento». */
const entorno = usarEntornoApi();
let de: dias.EscenarioDelDia;

const FALTAS = `${dias.RUTA_DE_DIAS}/faltas`;
const reporte = async (clave: string, periodo = 'desde=2026-03-01&hasta=2026-03-31') => {
  const respuesta = await de.cuenta.propietario.get(`/api/planilla/reportes/${clave}?${periodo}`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo as { filas: Array<Record<string, string | null>> };
};

beforeAll(async () => {
  de = await dias.prepararElDia(entorno, 'Faltas y reportes', 'propietariofaltas');
  const [vino, falto, permiso, libre] = de.gente.slice(1);
  const cuerpo = dias.cuerpoDelDia(de.escenario, {
    cuadrillaId: await dias.nuevaCuadrilla(de.cuenta, de.escenario),
    fecha: '2026-03-02',
    personas: [
      dias.presente(vino!),
      dias.presente(falto!, { situacion: 'falto' }),
      dias.presente(permiso!, { situacion: 'permiso' }),
      dias.presente(libre!, { situacion: 'no_le_tocaba' }),
    ],
    tarjetas: [dias.tarjeta(de.formas.porCaja, [vino!], { modoDeCantidad: 'por_persona' })],
  });
  (cuerpo.tarjetas![0] as { renglones: Record<string, unknown>[] }).renglones[0]!['cantidad'] = '40';
  const guardado = await de.cuenta.propietario.post(dias.RUTA_DE_DIAS, cuerpo);
  expect(guardado.estado, JSON.stringify(guardado.cuerpo)).toBe(201);
}, 120_000);

describe('faltas por clasificar', () => {
  it('lista a quien faltó o pidió permiso, sin «no le tocaba», y se va al registrar la ausencia', async () => {
    const [, falto, permiso] = de.gente.slice(1);
    const antes = (await de.cuenta.propietario.get(FALTAS)).cuerpo as Array<{ trabajadorId: string }>;
    expect(antes.map((f) => f.trabajadorId).sort()).toEqual([falto, permiso].sort());

    const ausencia = await de.cuenta.propietario.post(`${RUTA_DE_NOVEDADES}/campo`, {
      novedades: [
        {
          trabajadorId: falto,
          fecha: '2026-03-02',
          clase: 'ausencia',
          motivoDeAusencia: 'injustificada',
          cantidad: '1',
        },
      ],
    });
    expect(ausencia.estado, JSON.stringify(ausencia.cuerpo)).toBeLessThan(300);

    const despues = (await de.cuenta.propietario.get(`${FALTAS}?desde=2026-03-02&hasta=2026-03-02`)).cuerpo;
    expect(despues.map((f: { trabajadorId: string }) => f.trabajadorId)).toEqual([permiso]);
  });
});

describe('los reportes del día', () => {
  it('«Trabajo por día» trae la labor, la cantidad y el importe de quien vino', async () => {
    const { filas } = await reporte('trabajo-por-dia');

    expect(filas).toHaveLength(1);
    expect(filas[0]).toMatchObject({ forma: 'Por tarea', cantidad: '40', unidad: 'caja', importe: '80.00' });
  });

  it('«Trabajo por día» saca las horas extra una vez y los días de cada persona suman su asistencia', async () => {
    const [conExtra, soloSuma, unas] = [de.gente[5]!, de.gente[6]!, de.gente[7]!];
    const sumada = { forma: 'destajo', unidad: 'saco', seSumaAlDia: true };
    const aparte = await dias.crearForma(de.cuenta, sumada, { precio: '1' });
    const cuerpo = dias.cuerpoDelDia(de.escenario, {
      cuadrillaId: await dias.nuevaCuadrilla(de.cuenta, de.escenario),
      fecha: '2026-04-06',
      personas: [
        dias.presente(conExtra, { horasExtra: '2' }),
        dias.presente(soloSuma),
        dias.presente(unas, { horas: '5', causaDelDiaIncompleto: 'acordado' }),
      ],
      tarjetas: [
        dias.tarjeta(de.formas.porDia, [conExtra]),
        dias.tarjeta(aparte, [soloSuma], { orden: 2, renglones: [{ persona: soloSuma, cantidad: '3' }] }),
        dias.tarjeta(de.formas.porHora, [unas], { orden: 3, renglones: [{ persona: unas, horas: '4' }] }),
      ],
    });
    const guardado = await de.cuenta.propietario.post(dias.RUTA_DE_DIAS, cuerpo);
    expect(guardado.estado, JSON.stringify(guardado.cuerpo)).toBe(201);

    const { filas } = await reporte('trabajo-por-dia', 'desde=2026-04-06&hasta=2026-04-06');

    const resumen = filas.map((f) => [f['forma'], f['labor'] === 'Sin labor', f['dias'], f['horasExtra']]);
    expect(resumen.sort()).toEqual(
      [
        ['Por día', false, '1', '2'],
        ['Por tarea', false, '0', null],
        [null, true, '1', null],
        ['Por hora', false, '0.5', null],
        [null, true, '0.125', null],
      ].sort(),
    );
  });

  it('sin ver montos, «Trabajo por día» sale sin importe y el de complementos no se entrega', async () => {
    const sinMontos = await crearUsuarioConPermisos(entorno, de.cuenta, {
      nombres: 'Sin',
      apellidos: 'Montos',
      permisos: ['planilla.reportes.ver', 'planilla.grupos-de-pago.ver-todos', 'empresas.localidades.ver-todas'],
    });
    const periodo = 'desde=2026-03-01&hasta=2026-03-31';

    const trabajo = await sinMontos.get(`/api/planilla/reportes/trabajo-por-dia?${periodo}`);
    const complementos = await sinMontos.get(`/api/planilla/reportes/complementos?${periodo}`);

    expect(trabajo.cuerpo.filas).toHaveLength(1);
    expect(trabajo.cuerpo.filas[0]).not.toHaveProperty('importe');
    expect(complementos.estado).toBe(400);
  });

  it('«Quién necesitó complemento» sale de la planilla calculada', async () => {
    await configurar({ entorno, cuenta: de.cuenta }, 'planilla.minimo.complemento', 'todos');
    const planilla = await crearPlanillaDeLaSemana(de.cuenta, de.escenario, 0);
    const calculo = await de.cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/calcular`, {});
    expect(calculo.estado, JSON.stringify(calculo.cuerpo)).toBeLessThan(300);

    const { filas } = await reporte('complementos');

    expect(filas).toHaveLength(2);
    expect(filas[0]).toMatchObject({ fecha: '2026-03-02', planilla: 'Calculada' });
    expect(Number(filas[0]!['monto'])).toBeGreaterThan(0);
    expect(filas[0]!['labores']).toContain('caja');
  });
});
