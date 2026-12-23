import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import type { CuentaDePrueba } from './soporte/escenarios.js';
import * as dias from './planilla-dias.soporte.js';
import {
  RUTA_DE_NOVEDADES,
  RUTA_DE_PLANILLAS,
  crearPlanillaDeLaSemana,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';

/** PL-DIA-5a: guardar el día de la cuadrilla, sus cifras, sus rechazos y su seguridad. */
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let gente: string[];
let porDia: string;
let porCaja: string;
let porHora: string;

const guardar = (cuerpo: unknown) => cuenta.propietario.post(dias.RUTA_DE_DIAS, cuerpo);
const nueva = () => dias.nuevaCuadrilla(cuenta, escenario);
const dia = (datos: Parameters<typeof dias.cuerpoDelDia>[1]) => dias.cuerpoDelDia(escenario, datos);

async function guardado(cuerpo: unknown) {
  const respuesta = await guardar(cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo as { diaId: string; version: number; avisos: { codigo: string }[] };
}

async function rechazado(cuerpo: unknown, codigo: string) {
  const respuesta = await guardar(cuerpo);
  expect(respuesta.cuerpo.error?.codigo, JSON.stringify(respuesta.cuerpo)).toBe(codigo);
  return respuesta.cuerpo.error.mensaje as string;
}

const novedadesDelDia = (diaId: string) =>
  comoPropietario<{ trabajador_id: string; clase: string; cantidad: string; parte_garantizada: string | null }>(
    `select n.trabajador_id, n.clase, n.cantidad, n.parte_garantizada
       from planilla.novedades n join planilla.asistencias_del_dia a on a.id = n.asistencia_del_dia_id
      where a.dia_id = $1 and n.estado = 'vigente' order by n.clase, n.cantidad desc`,
    [diaId],
  );

const sinRastroDelDia = async (cuadrillaId: string) =>
  expect(
    await comoPropietario('select id from planilla.dias_de_cuadrilla where cuadrilla_id = $1', [cuadrillaId]),
  ).toEqual([]);

beforeAll(async () => {
  const preparado = await dias.prepararElDia(entorno, 'El día', 'propietarioeldia');
  ({ cuenta, escenario, gente } = preparado);
  ({ porDia, porCaja, porHora } = preparado.formas);
}, 120_000);

describe('guardar el día: casos con cifras', () => {
  it('caso 25: llovió y 12 personas hicieron medio día; cada una cobra Q130.00', async () => {
    const personas = gente.slice(0, 12);
    const { diaId } = await guardado(
      dia({
        cuadrillaId: await nueva(),
        fecha: '2026-03-02',
        personas: personas.map((id) => dias.presente(id, { medioDia: true, causaDelDiaIncompleto: 'lluvia' })),
        tarjetas: [dias.tarjeta(porDia, personas)],
      }),
    );
    const novedades = await novedadesDelDia(diaId);
    expect(novedades).toHaveLength(12);
    expect(novedades.every((n) => n.clase === 'dias' && Number(n.cantidad) === 1)).toBe(true);
    const asistencias = await comoPropietario<{ parte: string; causa_del_dia_incompleto: string }>(
      'select parte, causa_del_dia_incompleto from planilla.asistencias_del_dia where dia_id = $1',
      [diaId],
    );
    expect(asistencias.every((a) => Number(a.parte) === 0.5 && a.causa_del_dia_incompleto === 'lluvia')).toBe(true);
    const planilla = await crearPlanillaDeLaSemana(cuenta, escenario, 0);
    const calculo = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/calcular`, {});
    expect(calculo.estado, JSON.stringify(calculo.cuerpo)).toBeLessThan(300);
    const recibos = (await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${planilla.id}/recibos`)).cuerpo as Array<{
      trabajadorId: string;
      lineas: Array<{ codigo: string; monto: string }>;
    }>;
    const jornales = recibos
      .filter((r) => personas.includes(r.trabajadorId))
      .map((r) => r.lineas.find((l) => l.codigo === 'JORNAL')!.monto);
    expect(jornales).toEqual(Array(12).fill('130.00'));
  }, 60_000);

  it('caso 28: el total del grupo lo reparte el servidor (180 entre 4 y 100 entre 3)', async () => {
    for (const { total, cuantas, fecha, esperado } of [
      { total: '180', cuantas: 4, fecha: '2026-03-03', esperado: [45, 45, 45, 45] },
      { total: '100', cuantas: 3, fecha: '2026-03-04', esperado: [33.34, 33.33, 33.33] },
    ]) {
      const personas = gente.slice(0, cuantas);
      const { diaId } = await guardado(
        dia({
          cuadrillaId: await nueva(),
          fecha,
          personas: personas.map((id) => dias.presente(id)),
          tarjetas: [dias.tarjeta(porCaja, personas, { modoDeCantidad: 'total_del_grupo', totalDelGrupo: total })],
        }),
      );
      const renglones = await comoPropietario<{ cantidad: string }>(
        'select cantidad from planilla.renglones_del_dia where dia_id = $1 order by cantidad desc',
        [diaId],
      );
      expect(renglones.map((r) => Number(r.cantidad))).toEqual(esperado);
      const unidades = (await novedadesDelDia(diaId)).filter((n) => n.clase === 'unidades');
      expect(unidades.map((n) => Number(n.cantidad))).toEqual(esperado);
    }
  });

  it('las horas extra de quien va por jornal y el exceso de una labor por hora nacen aparte', async () => {
    const [jornalera, porHoras] = [gente[0]!, gente[1]!];
    const { diaId } = await guardado(
      dia({
        cuadrillaId: await nueva(),
        fecha: '2026-03-05',
        personas: [dias.presente(jornalera, { horasExtra: '2' }), dias.presente(porHoras)],
        tarjetas: [
          dias.tarjeta(porDia, [jornalera]),
          dias.tarjeta(porHora, [porHoras], { orden: 2, renglones: [{ persona: porHoras, horas: '10' }] }),
        ],
      }),
    );
    const novedades = await novedadesDelDia(diaId);
    const de = (id: string) =>
      novedades.filter((n) => n.trabajador_id === id).map((n) => [n.clase, Number(n.cantidad)]);
    expect(de(jornalera)).toEqual([
      ['dias', 1],
      ['horas', 2],
    ]);
    expect(de(porHoras)).toEqual([
      ['horas', 2],
      ['horas_ordinarias', 8],
    ]);
  });

  it('el día cortado por la empresa en una tarea garantiza el día entero; el acordado, no', async () => {
    const [a, b] = [gente[2]!, gente[3]!];
    const { diaId } = await guardado(
      dia({
        cuadrillaId: await nueva(),
        fecha: '2026-03-05',
        personas: [
          dias.presente(a, { medioDia: true }),
          dias.presente(b, { medioDia: true, causaDelDiaIncompleto: 'acordado' }),
        ],
        tarjetas: [dias.tarjeta(porCaja, [a, b], { renglones: [a, b].map((p) => ({ persona: p, cantidad: '10' })) })],
      }),
    );
    const novedades = await novedadesDelDia(diaId);
    const garantia = (id: string) => novedades.find((n) => n.trabajador_id === id)!.parte_garantizada;
    expect(Number(garantia(a))).toBe(1);
    expect(garantia(b)).toBeNull();
  });
});

describe('guardar el día: lo que no se puede', () => {
  it('nada queda a medias si falta el precio, la cantidad o hay que revisar las horas', async () => {
    const sinPrecio = await dias.crearForma(cuenta, { forma: 'destajo', unidad: 'saco' });
    const cuadrillaId = await nueva();
    const [persona] = [gente[4]!];
    const base = { cuadrillaId, fecha: '2026-03-06', personas: [dias.presente(persona)] };
    const conCantidad = { renglones: [{ persona, cantidad: '5' }] };
    await rechazado(dia({ ...base, tarjetas: [dias.tarjeta(sinPrecio, [persona], conCantidad)] }), 'sin_precio');
    await rechazado(dia({ ...base, tarjetas: [dias.tarjeta(porCaja, [persona])] }), 'sin_cantidad');
    const trece = { renglones: [{ persona, horas: '13' }] };
    await rechazado(dia({ ...base, tarjetas: [dias.tarjeta(porHora, [persona], trece)] }), 'horas_por_revisar');
    await sinRastroDelDia(cuadrillaId);
  });

  it('un envío con un precio se rechaza, y sin nombres ni dinero responde', async () => {
    const cuadrillaId = await nueva();
    const persona = gente[5]!;
    const cuerpo = dia({ cuadrillaId, fecha: '2026-03-06', personas: [dias.presente(persona)] });
    const conPrecio = { ...cuerpo, tarjetas: [{ ...dias.tarjeta(porDia, [persona]), precio: '500' }] };
    expect((await guardar(conPrecio)).estado).toBe(400);
    const respuesta = await guardado(cuerpo);
    expect(Object.keys(respuesta).sort()).toEqual(['avisos', 'diaId', 'labores', 'version']);
  });

  it('la misma clave devuelve lo mismo, y el día de la cuadrilla solo se anota una vez', async () => {
    const cuadrillaId = await nueva();
    const cuerpo = dia({ cuadrillaId, fecha: '2026-03-09', personas: [dias.presente(gente[6]!)] });
    const [uno, otro] = await Promise.all([guardar(cuerpo), guardar(cuerpo)]);
    expect([uno.estado, otro.estado]).toEqual([201, 201]);
    expect(uno.cuerpo.diaId).toBe(otro.cuerpo.diaId);
    const mensaje = await rechazado(
      dia({ cuadrillaId, fecha: '2026-03-09', personas: [dias.presente(gente[7]!)] }),
      'dia_ya_anotado',
    );
    expect(mensaje).toContain('Ese día ya lo anotó');
  });

  it('dos que guardan a la vez el mismo día: entra uno solo', async () => {
    const cuadrillaId = await nueva();
    const de = (persona: string) => dia({ cuadrillaId, fecha: '2026-03-10', personas: [dias.presente(persona)] });
    const respuestas = await Promise.all([guardar(de(gente[8]!)), guardar(de(gente[9]!))]);
    expect(respuestas.map((r) => r.estado).sort()).toEqual([201, 422]);
    const perdida = respuestas.find((r) => r.estado !== 201)!;
    expect(perdida.cuerpo.error.codigo).toBe('dia_ya_anotado');
  });

  it('nadie pasa de un día entre dos cuadrillas, «Novedades» y lo que ya es del día', async () => {
    const persona = gente[10]!;
    const medio = async (fecha: string) =>
      dia({
        cuadrillaId: await nueva(),
        fecha,
        personas: [dias.presente(persona, { medioDia: true, causaDelDiaIncompleto: 'acordado' })],
        tarjetas: [dias.tarjeta(porDia, [persona])],
      });
    await guardado(await medio('2026-03-11'));
    await guardado(await medio('2026-03-11'));
    const mensaje = await rechazado(await medio('2026-03-11'), 'persona_con_mas_de_un_dia');
    expect(mensaje).toContain('un día');

    const soloHoras = dia({
      cuadrillaId: await nueva(),
      fecha: '2026-03-12',
      personas: [dias.presente(persona)],
      tarjetas: [dias.tarjeta(porHora, [persona], { renglones: [{ persona, horas: '8' }] })],
    });
    await guardado(soloHoras);
    const aMano = await cuenta.propietario.post(`${RUTA_DE_NOVEDADES}/campo`, {
      novedades: [
        {
          trabajadorId: persona,
          fecha: '2026-03-12',
          clase: 'dias',
          conceptoId: escenario.conceptos.jornal,
          cantidad: '1',
        },
      ],
    });
    expect(aMano.estado).toBeGreaterThanOrEqual(400);
  });

  it('las novedades del día solo se cambian desde el día', async () => {
    const [fila] = await comoPropietario<{ id: string }>(
      "select id from planilla.novedades where empresa_id = $1 and origen = 'dia_de_cuadrilla' and planilla_id is null limit 1",
      [cuenta.empresaId],
    );
    const anulada = await cuenta.propietario.post(`${RUTA_DE_NOVEDADES}/${fila!.id}/anular`, {});
    expect(anulada.cuerpo.error?.codigo, JSON.stringify(anulada.cuerpo)).toContain('dia');
  });
});
