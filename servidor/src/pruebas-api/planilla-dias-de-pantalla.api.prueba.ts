import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import * as dias from './planilla-dias.soporte.js';
import { RUTA_DE_PLANILLAS, crearPlanillaDeLaSemana } from './planilla-planillas.soporte.js';

/** PL-DIA-5a: lo que la pantalla recibe al abrir, cuánto cuesta guardar 30 personas y lo que la base no deja hacer. */
const entorno = usarEntornoApi();
let de: dias.EscenarioDelDia;

const guardar = async (cuerpo: unknown) => {
  const respuesta = await de.cuenta.propietario.post(dias.RUTA_DE_DIAS, cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
};

async function diaDeDestajo(fecha: string, personas: string[], cambios: Record<string, unknown>) {
  const cuadrillaId = await dias.nuevaCuadrilla(de.cuenta, de.escenario);
  const tarjetas = [dias.tarjeta(de.formas.porCaja, personas, cambios)];
  const presentes = personas.map((id) => dias.presente(id));
  return {
    cuadrillaId,
    cuerpo: dias.cuerpoDelDia(de.escenario, { cuadrillaId, fecha, personas: presentes, tarjetas }),
  };
}

beforeAll(async () => {
  de = await dias.prepararElDia(entorno, 'La pantalla del día', 'propietariopantalladia');
}, 120_000);

describe('preparar y medir', () => {
  it('propone la gente y las labores del último día, sin precios ni cantidades', async () => {
    const personas = de.gente.slice(0, 3);
    const renglones = personas.map((persona) => ({ persona, cantidad: '7' }));
    const { cuadrillaId, cuerpo } = await diaDeDestajo('2026-03-17', personas, { renglones });
    await guardar(cuerpo);
    const consulta = `cuadrillaId=${cuadrillaId}&localidadId=${de.escenario.localidadId}&fecha=2026-03-18`;
    const pantalla = await de.cuenta.propietario.get(`${dias.RUTA_DE_DIAS}/pantalla?${consulta}`);
    expect(pantalla.estado, JSON.stringify(pantalla.cuerpo)).toBe(200);
    expect(pantalla.cuerpo.personas.map((p: { trabajadorId: string }) => p.trabajadorId).sort()).toEqual(
      [...personas].sort(),
    );
    expect(pantalla.cuerpo.tarjetas).toHaveLength(1);
    expect(pantalla.cuerpo.semana).toHaveLength(7);
    expect(JSON.stringify(pantalla.cuerpo)).not.toMatch(/"precio|"monto|"salario|"cantidad":/);
  });

  it('guarda 30 personas con las mismas consultas que 5, en una transacción', async () => {
    const medir = async (cuantas: number, fecha: string) => {
      const total = { modoDeCantidad: 'total_del_grupo', totalDelGrupo: '600' };
      const { cuerpo } = await diaDeDestajo(fecha, de.gente.slice(0, cuantas), total);
      const espia = vi.spyOn(pg.Client.prototype, 'query');
      const inicio = performance.now();
      await guardar(cuerpo);
      const tiempo = performance.now() - inicio;
      const consultas = espia.mock.calls.length;
      espia.mockRestore();
      return { consultas, tiempo };
    };
    const cinco = await medir(5, '2026-03-19');
    const treinta = await medir(30, '2026-03-20');
    expect(treinta.consultas).toBe(cinco.consultas);
    // El tope era 60 (se gastaban 59) cuando una labor sin destino no preguntaba nada a Cultivos, y por eso el jornal
    // podía quedar dos veces sin aviso (CUADRE-12). La pregunta nueva es una sola, no crece con la gente.
    expect(treinta.consultas).toBeLessThan(61);
    expect(treinta.tiempo).toBeLessThan(5_000);
  });
});

describe('lo que ayuda a armar el día', () => {
  it('lista las cuadrillas propias abiertas y busca a quien no salió en la propuesta, sin sueldos', async () => {
    const { cuenta, escenario, gente } = de;
    const cuadrillaId = await dias.nuevaCuadrilla(cuenta, escenario);
    const cuadrillas = await cuenta.propietario.get(`${dias.RUTA_DE_DIAS}/cuadrillas`);
    expect(cuadrillas.estado, JSON.stringify(cuadrillas.cuerpo)).toBe(200);
    expect(cuadrillas.cuerpo).toContainEqual(
      expect.objectContaining({ id: cuadrillaId, localidadId: escenario.localidadId }),
    );
    const consulta = `cuadrillaId=${cuadrillaId}&localidadId=${escenario.localidadId}&fecha=2026-03-25`;
    const pantalla = await cuenta.propietario.get(`${dias.RUTA_DE_DIAS}/pantalla?${consulta}`);
    const [conocida] = pantalla.cuerpo.personas as Array<{ codigo: string; horasDeJornada: number }>;
    expect(conocida!.horasDeJornada).toBe(8);
    const buscar = `${dias.RUTA_DE_DIAS}/personas?${consulta}&buscar=`;
    const halladas = await cuenta.propietario.get(`${buscar}${conocida!.codigo}`);
    expect(halladas.cuerpo.map((p: { codigo: string }) => p.codigo)).toContain(conocida!.codigo);
    expect(JSON.stringify(halladas.cuerpo)).not.toMatch(/"precio|"monto|"salario/);
    expect((await cuenta.propietario.get(`${buscar}a`)).cuerpo).toEqual([]);
    // Quien se agregó buscando vuelve en la lista con su borrador.
    const otra = await dias.nuevaCuadrilla(cuenta, escenario);
    const nueva = `cuadrillaId=${otra}&localidadId=${escenario.localidadId}&fecha=2026-03-26`;
    const contenido = { personas: [dias.presente(gente[0]!)], tarjetas: [] };
    const guardado = await cuenta.propietario.put(`${dias.RUTA_DE_DIAS}/borrador`, {
      cuadrillaId: otra,
      localidadId: escenario.localidadId,
      fecha: '2026-03-26',
      contenido,
    });
    expect(guardado.estado, JSON.stringify(guardado.cuerpo)).toBe(200);
    const recuperada = await cuenta.propietario.get(`${dias.RUTA_DE_DIAS}/pantalla?${nueva}`);
    expect(recuperada.cuerpo.personas.map((p: { trabajadorId: string }) => p.trabajadorId)).toContain(gente[0]);
  });
});

describe('el cálculo de lo anotado en el día', () => {
  it('mide el mínimo con la actividad de la labor, no con la de la condición de la persona (§4.4)', async () => {
    const { cuenta, escenario } = de;
    const persona = de.gente[29]!;
    const forma = { forma: 'destajo', unidad: 'bulto' };
    const noAgricola = await dias.crearForma(cuenta, forma, { precio: '2', actividad: 'no_agricola' });
    const fecha = '2026-03-23';
    const tarjetas = [dias.tarjeta(noAgricola, [persona], { renglones: [{ persona, cantidad: '10' }] })];
    const cuadrillaId = await dias.nuevaCuadrilla(cuenta, escenario);
    const personas = [dias.presente(persona)];
    await guardar(dias.cuerpoDelDia(escenario, { cuadrillaId, fecha, personas, tarjetas }));
    const planilla = await crearPlanillaDeLaSemana(cuenta, escenario, 3);
    const calculo = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/calcular`, {});
    expect(calculo.estado, JSON.stringify(calculo.cuerpo)).toBeLessThan(300);
    const recibos = (await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${planilla.id}/recibos`)).cuerpo as Array<{
      trabajadorId: string;
      avisos: Array<{ codigo: string; detalle: string; monto?: string }>;
    }>;
    const aviso = recibos
      .find((r) => r.trabajadorId === persona)!
      .avisos.find((a) => a.codigo === 'complemento_no_pagado' && a.detalle === fecha);
    // Guatemala en 2026: el jornal de Q130.00 ya pasa del agrícola de su condición (Q124.64), no del no agrícola (Q131.58).
    expect(aviso?.monto).toBe('1.58');
  }, 60_000);
});

describe('la base cuida el día', () => {
  const delDia = async () =>
    (
      await comoPropietario<{ id: string }>(
        `select id from planilla.novedades
          where empresa_id = $1 and origen = 'dia_de_cuadrilla' and estado = 'vigente' and planilla_id is null limit 1`,
        [de.cuenta.empresaId],
      )
    )[0]!.id;

  it('no deja anular la novedad de un día que sigue vigente, ni siquiera al dueño de la base', async () => {
    await expect(
      comoPropietario("update planilla.novedades set estado = 'anulada' where id = $1", [await delDia()]),
    ).rejects.toThrow('dia_sin_sus_novedades');
  });

  it('da los permisos del día a quien ya hacía lo mismo con las jornadas, sin juntar dos roles', async () => {
    const rol = async (nombre: string, acciones: string[]) => {
      const permisos = acciones.map((accion) => `planilla.jornadas-de-cuadrilla.${accion}`);
      return (await de.cuenta.propietario.post('/api/roles', { nombre, permisos })).cuerpo.id as string;
    };
    const todo = await rol('Jornadas completo', ['ver', 'repartir', 'anular']);
    const reparte = await rol('Solo reparte', ['repartir']);
    const archivo = new URL('../modulos/planilla/migraciones/0108_pl_dia_5a_funciones_del_dia.sql', import.meta.url);
    const inserciones = (await readFile(archivo, 'utf8'))
      .split('--> statement-breakpoint')
      .filter((parte) => parte.includes('core.rol_permisos'));
    for (const insercion of inserciones) await comoPropietario(insercion, []);
    const delRol = async (rolId: string) =>
      (
        await comoPropietario<{ permiso: string }>(
          "select permiso from core.rol_permisos where rol_id = $1 and permiso like '%dias-de%' order by permiso",
          [rolId],
        )
      ).map((f) => f.permiso.split('.').at(-1));

    expect(await delRol(todo)).toEqual(['anular', 'crear', 'editar', 'ver']);
    expect(await delRol(reparte)).toEqual(['crear']);
  });
});
