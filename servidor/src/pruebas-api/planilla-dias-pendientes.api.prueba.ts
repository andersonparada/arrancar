import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { crearPuesto } from './planilla-cuadrillas-revision.soporte.js';
import * as dias from './planilla-dias.soporte.js';
import { RUTA_DE_PLANILLAS, crearPlanillaDeLaSemana } from './planilla-planillas.soporte.js';

/** PL-DIA-5b: lo que queda pendiente o por revisar, y cómo detiene el cálculo y la aprobación. */
const entorno = usarEntornoApi();
let de: dias.EscenarioDelDia;
let aDestajo: string;
let porSaco: string;
let aprobador: ClienteApi;

const nueva = () => dias.nuevaCuadrilla(de.cuenta, de.escenario);
const dia = (datos: Parameters<typeof dias.cuerpoDelDia>[1]) => dias.cuerpoDelDia(de.escenario, datos);

async function guardado(cuerpo: unknown) {
  const respuesta = await de.cuenta.propietario.post(dias.RUTA_DE_DIAS, cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo as { diaId: string; avisos: { codigo: string; mensaje: string }[] };
}

const codigos = ({ avisos }: { avisos: { codigo: string }[] }) => avisos.map(({ codigo }) => codigo);

const novedadesDe = (diaId: string) =>
  comoPropietario<{ trabajador_id: string; clase: string; cantidad: string }>(
    `select n.trabajador_id, n.clase, n.cantidad::text as cantidad
       from planilla.novedades n join planilla.asistencias_del_dia a on a.id = n.asistencia_del_dia_id
      where a.dia_id = $1 and n.estado = 'vigente' order by n.clase, n.cantidad desc`,
    [diaId],
  );

const revisionesDe = (diaId: string) =>
  comoPropietario<{ causa: string; horas: string | null }>(
    'select causa, horas from planilla.revisiones_del_dia where dia_id = $1 order by causa',
    [diaId],
  );

const calcular = (planillaId: string) => de.cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});

beforeAll(async () => {
  de = await dias.prepararElDia(entorno, 'El día pendiente', 'propietariodiapendiente');
  const puestoId = await crearPuesto(de.cuenta, { tipoDePago: 'destajo', salarioBase: null, unidadDelSalario: null });
  [aDestajo] = (await dias.darDeAltaVarias(de.cuenta, de.escenario, { cuantas: 1, puestoId })) as [string];
  porSaco = await dias.crearForma(de.cuenta, { forma: 'destajo', unidad: 'saco' });
  aprobador = await crearUsuarioConPermisos(entorno, de.cuenta, {
    nombres: 'Aprueba',
    apellidos: 'Días',
    permisos: [
      'planilla.planillas.ver',
      'planilla.planillas.aprobar',
      'planilla.montos.ver',
      'planilla.grupos-de-pago.ver-todos',
      'empresas.localidades.ver-todas',
    ],
  });
}, 120_000);

describe('lo que queda pendiente', () => {
  it('se guarda sin precio, sin cantidad y sin labor, y la planilla no se calcula', async () => {
    const [sinPrecio, sinCantidad, libre] = [de.gente[1]!, de.gente[2]!, de.gente[3]!];
    const respuesta = await guardado(
      dia({
        cuadrillaId: await nueva(),
        fecha: '2026-03-02',
        personas: [sinPrecio, sinCantidad, libre, aDestajo].map((id) => dias.presente(id)),
        tarjetas: [
          dias.tarjeta(porSaco, [sinPrecio], { renglones: [{ persona: sinPrecio, cantidad: '5' }] }),
          dias.tarjeta(de.formas.porCaja, [sinCantidad], { orden: 2 }),
        ],
      }),
    );

    expect(codigos(respuesta)).toEqual(
      expect.arrayContaining(['sin_precio', 'sin_cantidad', 'sin_labor', 'sin_labor_a_destajo']),
    );
    const novedades = await novedadesDe(respuesta.diaId);
    expect(novedades.map((n) => n.trabajador_id)).toEqual([libre]);
    const planilla = await crearPlanillaDeLaSemana(de.cuenta, de.escenario, 0);
    const calculo = await calcular(planilla.id);
    expect(calculo.cuerpo.error?.codigo, JSON.stringify(calculo.cuerpo)).toBe('dias_por_completar');
    expect(calculo.cuerpo.error.mensaje).toBe(
      'No se puede calcular: faltan 1 precio, 1 cantidad y 1 persona sin labor.',
    );
    expect(calculo.cuerpo.error.detalles.dias).toHaveLength(3);
  });

  it('la parte sin labor no se redondea: medio día, una hora y tres octavos', async () => {
    const persona = de.gente[4]!;
    const { diaId } = await guardado(
      dia({
        cuadrillaId: await nueva(),
        fecha: '2026-03-23',
        personas: [dias.presente(persona)],
        tarjetas: [
          dias.tarjeta(de.formas.porDia, [persona], { renglones: [{ persona, parte: '0.5' }] }),
          dias.tarjeta(de.formas.porHora, [persona], { orden: 2, renglones: [{ persona, horas: '1' }] }),
        ],
      }),
    );

    const deDias = (await novedadesDe(diaId)).filter((n) => n.clase === 'dias');
    expect(deDias.map((n) => n.cantidad)).toEqual(['0.50', '0.375']);
    // La parte sin labor trae actividad nula: el mínimo la compara con el de su condición.
    const actividades = await comoPropietario<{ actividad: string | null }>(
      `select f.actividad
         from planilla.asistencias_del_dia a,
              set_config('app.empresa_id', a.empresa_id::text, true) as empresa,
              planilla.actividades_de_las_asistencias(array[a.id]) f
        where a.dia_id = $1 order by f.actividad nulls last`,
      [diaId],
    );
    expect(actividades.map(({ actividad }) => actividad)).toEqual(['agricola', null]);
    const planilla = await crearPlanillaDeLaSemana(de.cuenta, de.escenario, 3);
    const calculo = await calcular(planilla.id);
    expect(calculo.estado, JSON.stringify(calculo.cuerpo)).toBe(200);
  });
});

describe('lo que queda por revisar', () => {
  it('casos 29 y 31: descanso y horas de más dejan calcular y no dejan aprobar', async () => {
    const [enDomingo, trece] = [de.gente[5]!, de.gente[6]!];
    const domingo = await guardado(
      dia({
        cuadrillaId: await nueva(),
        fecha: '2026-03-15',
        personas: [dias.presente(enDomingo)],
        tarjetas: [dias.tarjeta(de.formas.porDia, [enDomingo])],
      }),
    );
    const largo = await guardado(
      dia({
        cuadrillaId: await nueva(),
        fecha: '2026-03-10',
        personas: [dias.presente(trece)],
        tarjetas: [dias.tarjeta(de.formas.porHora, [trece], { renglones: [{ persona: trece, horas: '13' }] })],
      }),
    );

    expect(codigos(domingo)).toContain('descanso_o_asueto');
    expect(await novedadesDe(domingo.diaId)).toEqual([]);
    expect(await revisionesDe(domingo.diaId)).toEqual([{ causa: 'descanso_o_asueto', horas: null }]);
    expect(codigos(largo)).toContain('horas_por_revisar');
    expect((await novedadesDe(largo.diaId)).map((n) => [n.clase, Number(n.cantidad)])).toEqual([
      ['horas', 4],
      ['horas_ordinarias', 8],
    ]);
    expect(await revisionesDe(largo.diaId)).toEqual([{ causa: 'horas_sobre_el_maximo', horas: '1.00' }]);
    const planilla = await crearPlanillaDeLaSemana(de.cuenta, de.escenario, 1);
    const calculo = await calcular(planilla.id);
    expect(calculo.estado, JSON.stringify(calculo.cuerpo)).toBe(200);
    const ficha = await aprobador.get(`${RUTA_DE_PLANILLAS}/${planilla.id}/cambios-desde-la-ultima`);
    expect(JSON.stringify(ficha.cuerpo)).toContain('dia_de_cuadrilla');
    expect(JSON.stringify(ficha.cuerpo)).toContain('precio_de_labor');
    const rechazada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/aprobar`, {});
    expect(rechazada.cuerpo.error?.codigo, JSON.stringify(rechazada.cuerpo)).toBe('revisiones_sin_atender');
  }, 60_000);

  it('avisa si quien vino tiene una ausencia anotada', async () => {
    const persona = de.gente[7]!;
    const ausencia = await de.cuenta.propietario.post('/api/planilla/novedades/campo', {
      novedades: [
        {
          trabajadorId: persona,
          fecha: '2026-03-11',
          clase: 'ausencia',
          cantidad: '1',
          conceptoId: null,
          motivoDeAusencia: 'injustificada',
        },
      ],
    });
    expect(ausencia.estado, JSON.stringify(ausencia.cuerpo)).toBeLessThan(300);

    const respuesta = await guardado(
      dia({ cuadrillaId: await nueva(), fecha: '2026-03-11', personas: [dias.presente(persona)] }),
    );

    expect(codigos(respuesta)).toContain('asistente_con_ausencia');
  });
});
