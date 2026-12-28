/**
 * GOCE-1b: cada forma en que una condición paga salario ordinario o bonificación voluntaria, con el goce registrado antes y después de calcular y de
 * aprobar la ordinaria. Lo de los días del goce (jueves a sábado) sale una sola vez: o la ordinaria no lo paga, o el goce
 * aparte no se registra.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { armarContabilidadDePlanilla, type ContabilidadDePlanilla } from './contabilidad-planilla.soporte.js';
import { configurar } from './planilla-cuadrillas-revision.soporte.js';
import { apagarElComplemento, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import {
  aprobar,
  calcular,
  calcularBien,
  FORMAS,
  ordinaria,
  personaDe,
  registrar,
  SIN_REBAJA,
  type Forma,
} from './planilla-vacaciones-formas.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let contabilidad: ContabilidadDePlanilla;
const escenarios: EscenarioDePlanilla[] = [];
/** La del monto por mes en la semana que empieza en marzo y termina en abril, y la que cambia de condición. */
let partida: EscenarioDePlanilla;
let cambiada: EscenarioDePlanilla;

/** El salario y la bonificación voluntaria que los recibos de la planilla pagan por la condición misma, en centavos. */
async function pagadoPorLaCondicion(planillaId: string): Promise<number> {
  const [fila] = await comoPropietario<{ monto: number }>(
    `select coalesce(sum(round(l.monto * 100)), 0)::int as monto
       from planilla.lineas_de_recibo l join planilla.recibos r on r.id = l.recibo_id
      where r.planilla_id = $1 and l.origen = 'condicion' and l.naturaleza in ('salario_ordinario', 'bonificacion_voluntaria')`,
    [planillaId],
  );
  return fila!.monto;
}

beforeAll(async () => {
  const modulos = ['terceros', 'planilla', 'bancos', 'contabilidad'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Formas y goces', usuario: 'propietarioformas', modulos });
  await apagarElComplemento(entorno, cuenta);
  await configurar({ entorno, cuenta }, 'planilla.aprobacion.exigir_motivo_dias_sin_anotar', false);
  for (const [indice, forma] of FORMAS.entries()) escenarios.push(await personaDe(cuenta, { ...forma, indice }));
  const porMes = FORMAS.find(({ nombre }) => nombre === 'el monto por mes')!;
  partida = await personaDe(cuenta, { ...porMes, indice: 20 });
  cambiada = await personaDe(cuenta, { ...FORMAS[3]!, indice: 21 });
  const datos = { cuenta, escenario: escenarios[0]! };
  contabilidad = await armarContabilidadDePlanilla(entorno, datos, { nombre: 'Formas' });
}, 180_000);

describe.each(FORMAS.map((forma, indice) => ({ ...forma, indice })))('$nombre', (forma) => {
  it('con la ordinaria ya calculada y ya aprobada, lo que pagó no se vuelve a pagar', async () => {
    const persona = escenarios[forma.indice]!;
    const planillaId = await ordinaria(cuenta, persona, { forma: forma, n: 0 });
    await calcularBien(cuenta, planillaId);
    expect(await registrar(cuenta, persona, { primerDia: '2026-03-05' })).toBe(forma.calculada);

    await aprobar(contabilidad, planillaId);

    expect(await registrar(cuenta, persona, { primerDia: '2026-03-05' })).toBe(forma.aprobada);
  });

  it('registrado antes, la ordinaria no paga esos días o el goce no se registra', async () => {
    const persona = escenarios[forma.indice]!;
    const respuesta = await registrar(cuenta, persona, { primerDia: '2026-03-12' });
    if (forma.conGoce === null) return expect(respuesta).toBe(SIN_REBAJA);
    expect(respuesta).toBeNull();
    const planillaId = await ordinaria(cuenta, persona, { forma: forma, n: 1 });

    await calcularBien(cuenta, planillaId);
    await aprobar(contabilidad, planillaId);

    expect(await pagadoPorLaCondicion(planillaId)).toBe(forma.conGoce);
  });
});

describe('un monto por mes en la semana que empieza en marzo y termina en abril', () => {
  // Sin días anotados: el monto por mes se paga aunque no se anote nada y así no se cruza con el goce.
  const forma = { tipoDePago: 'sueldo' } as Forma;

  it('el goce en cualquiera de sus dos meses no se registra: antes, calculada ni aprobada', async () => {
    expect(await registrar(cuenta, partida, { primerDia: '2026-03-30', diasHabiles: '2' })).toBe(SIN_REBAJA);
    const planillaId = await ordinaria(cuenta, partida, { forma: forma, n: 4 });
    await calcularBien(cuenta, planillaId);
    expect(await registrar(cuenta, partida, { primerDia: '2026-03-30', diasHabiles: '2' })).toBe(SIN_REBAJA);
    await aprobar(contabilidad, planillaId);

    expect(await registrar(cuenta, partida, { primerDia: '2026-03-30', diasHabiles: '2' })).toBe(SIN_REBAJA);
  });
});

describe('la condición cambia después de registrar el goce', () => {
  it('si pasa a una cantidad fija, la ordinaria no se calcula y dice qué hacer', async () => {
    expect(await registrar(cuenta, cambiada, { primerDia: '2026-03-12' })).toBeNull();
    await comoPropietario(
      `update planilla.conceptos set forma_de_calculo = 'por_dia' where id in
         (select concepto_id from planilla.conceptos_de_condicion where condicion_id = $1)`,
      [cambiada.condicionId],
    );
    await comoPropietario(`update planilla.conceptos_de_condicion set cantidad = 6 where condicion_id = $1`, [
      cambiada.condicionId,
    ]);
    const planillaId = await ordinaria(cuenta, cambiada, { forma: FORMAS[3]!, n: 1 });

    const respuesta = await calcular(cuenta, planillaId);

    expect(respuesta.cuerpo.error?.codigo, JSON.stringify(respuesta.cuerpo)).toBe(SIN_REBAJA);
    expect(respuesta.cuerpo.error.mensaje).toContain('quite la cantidad');
  });
});
