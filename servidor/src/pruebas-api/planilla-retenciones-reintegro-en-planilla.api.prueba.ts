/** PL-EMB-1, paso 5b (§43.16 G): el reintegro que no cabe en la fecha de la planilla se resuelve el mismo día. */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearTerceroDePrueba } from './soporte/escenario-de-contratos.js';
import { RUTA_DE_DESCUENTOS, crearDescuento, planillaConDias, prestamoDe } from './planilla-descuentos.soporte.js';
import { RUTA_DE_PLANILLAS } from './planilla-planillas.soporte.js';
import {
  aprobar,
  aprobarSemana,
  calcular,
  codigoDe,
  prepararEmbargoRetenido,
} from './planilla-embargos-reintegro.soporte.js';

const entorno = usarEntornoApi();
let base: Awaited<ReturnType<typeof prepararEmbargoRetenido>>;
let cuota: string;
let planillaIntermedia: string;

beforeAll(async () => {
  base = await prepararEmbargoRetenido(entorno, 'Reintegro sin fecha');
  const sindicato = await crearTerceroDePrueba(base.cuenta.propietario, 'Sindicato de prueba');
  cuota = (
    await crearDescuento(
      base.cuenta.propietario,
      prestamoDe(base.escenario, { clase: 'cuota_sindical', beneficiarioTerceroId: sindicato, cuota: '15.00' }),
    )
  ).id;
  // Dos semanas posteriores a la que se va a calcular: hasta la fecha de esta solo se habrá retenido su propia cuota.
  await aprobarSemana(base, 3);
  await aprobarSemana(base, 4);
});

describe('un reintegro mayor que lo retenido hasta la fecha de la planilla', () => {
  let reintegro: string;

  it('se registra, y al calcular la planilla avisa sin bloquear', async () => {
    const registrado = await base.cuenta.propietario.post(`${RUTA_DE_DESCUENTOS}/${cuota}/reintegros`, {
      monto: '30.00',
      motivo: 'Se descontó de más al trabajador',
    });
    expect(registrado.estado, JSON.stringify(registrado.cuerpo)).toBe(201);
    reintegro = registrado.cuerpo.id;
    // La novedad nace con la fecha de hoy: se corre a la semana que se va a calcular, como en una planilla atrasada.
    await comoPropietario(`update planilla.novedades set fecha = '2026-03-18' where id = $1`, [
      registrado.cuerpo.novedadId,
    ]);
    planillaIntermedia = await planillaConDias(base.cuenta, { escenario: base.escenario, semana: 2 });

    const calculada = await calcular(base, planillaIntermedia);

    const codigos = calculada.cuerpo.advertencias.map(({ codigo }: { codigo: string }) => codigo);
    expect(codigos).toContain('reintegro_sin_fecha_posible');
    const ficha = await base.cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${planillaIntermedia}`);
    expect(JSON.stringify(ficha.cuerpo.advertencias)).toContain('reintegro_sin_fecha_posible');
  });

  it('no se aprueba hasta anular el reintegro y volver a calcular', async () => {
    const rechazada = await aprobar(base, planillaIntermedia);
    expect(codigoDe(rechazada)).toBe('planilla_con_descuentos_por_revisar');

    const anulado = await base.cuenta.propietario.post(
      `${RUTA_DE_DESCUENTOS}/${cuota}/reintegros/${reintegro}/anular`,
      { motivo: 'No cabía en la planilla' },
    );
    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    await calcular(base, planillaIntermedia);

    const aprobada = await aprobar(base, planillaIntermedia);
    expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
  });
});
