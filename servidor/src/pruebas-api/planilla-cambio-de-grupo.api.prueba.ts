import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta } from './soporte/escenarios.js';
import {
  aprobar,
  crearAprobador,
  pedir,
  personaQueCambiaDeGrupo,
  planillaCalculada,
  registrarYCalcular,
  septimoDe,
  septimosDe,
  type PruebaDeCambioDeGrupo,
} from './planilla-cambio-de-grupo.soporte.js';
import { RUTA_DE_PLANILLAS, novedadDeDias, semana, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';

/**
 * El séptimo de quien cambia de grupo a media semana, sumando todos sus recibos (PL-DESC-a, punto 1): jornal de Q150,
 * así que cada día acreditado vale Q25 de séptimo.
 */
const entorno = usarEntornoApi();
let prueba: PruebaDeCambioDeGrupo;

const FUENTE = 'Acuerdo de prueba del cambio de grupo';
const quitarCifra = () => comoPropietario(`delete from planilla.parametros_legales where fuente = '${FUENTE}'`, []);

beforeAll(async () => {
  await quitarCifra();
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: FUENTE,
  });
  expect(cifra.estado, JSON.stringify(cifra.cuerpo)).toBe(201);
  const cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Cambio',
    usuario: 'propietariocambio',
    modulos: ['terceros', 'planilla'],
  });
  prueba = { entorno, cuenta, aprobador: await crearAprobador(entorno, cuenta) };
});

afterAll(quitarCifra);

const dias = (escenario: EscenarioDePlanilla, ...fechas: string[]) =>
  fechas.map((fecha) => novedadDeDias(escenario, fecha));

const complementariaDe = async (planillaId: string, novedades: object[]) => {
  const { id } = await pedir(prueba, `${RUTA_DE_PLANILLAS}/${planillaId}/complementaria`, {});
  await registrarYCalcular(prueba, id, novedades);
  return id as string;
};

describe('cambio de grupo de pago a media semana (PL-DESC-a)', () => {
  it('sin aprobar la del otro grupo, la complementaria no paga su asueto; los tres recibos suman 5 días', async () => {
    // El 1 de mayo (viernes) es del primer grupo; desde el sábado 2 la persona es del segundo.
    const { origen, destino } = await personaQueCambiaDeGrupo(prueba, { desde: '2026-05-02', numero: 910 });
    const periodo = semana(8);
    const primera = await planillaCalculada(prueba, {
      grupoDePagoId: origen.grupoDePagoId,
      periodo,
      novedades: dias(origen, '2026-04-27', '2026-04-28'),
    });
    const segunda = await planillaCalculada(prueba, {
      grupoDePagoId: destino.grupoDePagoId,
      periodo,
      novedades: dias(origen, '2026-05-02'),
    });
    await aprobar(prueba, segunda);
    const complementaria = await complementariaDe(segunda, dias(origen, '2026-05-03'));

    expect(await septimoDe(prueba, primera)).toEqual(['75.00', '3.00']);
    expect(await septimoDe(prueba, segunda)).toEqual(['25.00', '1.00']);
    expect(await septimoDe(prueba, complementaria)).toEqual(['25.00', '2.00']);
  });

  it('con el otro grupo quincenal ya aprobado, la complementaria resta el séptimo que pagó su quincena', async () => {
    const { origen, destino } = await personaQueCambiaDeGrupo(prueba, {
      desde: '2026-03-05',
      numero: 920,
      segundoEsQuincenal: true,
    });
    const primera = await planillaCalculada(prueba, {
      grupoDePagoId: origen.grupoDePagoId,
      periodo: semana(0),
      novedades: dias(origen, '2026-03-02', '2026-03-03'),
    });
    await aprobar(prueba, primera);
    const segunda = await planillaCalculada(prueba, {
      grupoDePagoId: destino.grupoDePagoId,
      periodo: { desde: '2026-03-01', hasta: '2026-03-15' },
      novedades: dias(origen, '2026-03-05', '2026-03-06'),
    });
    await aprobar(prueba, segunda);
    const complementaria = await complementariaDe(primera, dias(origen, '2026-03-04'));

    expect(await septimoDe(prueba, primera)).toEqual(['50.00', '2.00']);
    expect(await septimoDe(prueba, segunda)).toEqual(['50.00', '2.00']);
    // 5 días × Q150 ÷ 6 = Q125 en total: faltan Q25.
    expect(await septimoDe(prueba, complementaria)).toEqual(['25.00', '5.00']);
  });

  it('con la quincena anclada en jueves, la complementaria no paga de más y lo avisa', async () => {
    const { origen, destino } = await personaQueCambiaDeGrupo(prueba, {
      desde: '2026-03-05',
      numero: 930,
      segundoEsQuincenal: true,
      descansoDelSegundo: 3,
    });
    const primera = await planillaCalculada(prueba, {
      grupoDePagoId: origen.grupoDePagoId,
      periodo: semana(0),
      novedades: dias(origen, '2026-03-02', '2026-03-03'),
    });
    await aprobar(prueba, primera);
    const segunda = await planillaCalculada(prueba, {
      grupoDePagoId: destino.grupoDePagoId,
      periodo: { desde: '2026-03-01', hasta: '2026-03-15' },
      novedades: dias(origen, '2026-03-05', '2026-03-06'),
    });
    await aprobar(prueba, segunda);
    const complementaria = await complementariaDe(primera, dias(origen, '2026-03-04'));

    expect(await septimoDe(prueba, segunda)).toEqual(['50.00', '2.00']);
    // Q50 + Q50 + Q25 = 5 días × Q150 ÷ 6.
    expect(await septimoDe(prueba, complementaria)).toEqual(['25.00', '3.00']);
    const recibos = await prueba.cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${complementaria}/recibos`);
    expect(JSON.stringify(recibos.cuerpo)).toContain('septimo_de_grupo_con_otra_semana');
  });

  it('la quincena que empieza en el último día de la semana no vuelve a pagar el séptimo que pagó la semanal', async () => {
    // El domingo 16 de agosto cierra la semana del 10 y abre la quincena del grupo nuevo.
    const { origen, destino } = await personaQueCambiaDeGrupo(prueba, {
      desde: '2026-08-16',
      numero: 940,
      segundoEsQuincenal: true,
    });
    const semanal = await planillaCalculada(prueba, {
      grupoDePagoId: origen.grupoDePagoId,
      periodo: semana(23),
      novedades: dias(origen, '2026-08-10', '2026-08-11', '2026-08-12', '2026-08-13', '2026-08-14'),
    });
    await aprobar(prueba, semanal);
    const quincena = await planillaCalculada(prueba, {
      grupoDePagoId: destino.grupoDePagoId,
      periodo: { desde: '2026-08-16', hasta: '2026-08-31' },
      novedades: dias(origen, '2026-08-17'),
    });

    expect(await septimoDe(prueba, semanal)).toEqual(['125.00', '5.00']);
    // Solo el de la semana del 17, con su único día.
    expect(await septimosDe(prueba, quincena)).toEqual(['25.00']);
  });

  it('lo ya pagado respeta el rango pedido: el asueto es del mismo grupo y el séptimo de las semanas del rango', async () => {
    const delRango = (desde: string, hasta: string) =>
      comoPropietario(
        `with contexto as materialized (
           select set_config('app.empresa_id', empresa_id::text, true), id, empresa_id, grupo_de_pago_id
             from planilla.planillas
            where tipo = 'complementaria' and desde = '2026-03-02')
         select f.* from contexto c, planilla.septimo_y_asueto_ya_pagados(
           c.id, array(select id from planilla.trabajadores where empresa_id = c.empresa_id), $1, $2, c.grupo_de_pago_id) f`,
        [desde, hasta],
      );

    expect(await delRango('2026-03-02', '2026-03-08')).not.toEqual([]);
    expect(await delRango('2026-06-01', '2026-06-07')).toEqual([]);
  });
});
