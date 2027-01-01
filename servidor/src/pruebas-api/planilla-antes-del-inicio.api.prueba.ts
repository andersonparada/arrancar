import { beforeAll, describe, expect, it } from 'vitest';
import { fijarElInicioDeLaEmpresa } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { fijarVariableDePlanilla, planillaAprobada } from './planilla-pagos.soporte.js';
import {
  crearPlanillaDeLaSemana,
  fechasHabiles,
  novedadDeDias,
  prepararPlanilla,
  RUTA_DE_PLANILLAS,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';

/**
 * CT-ORI-p: lo terminado antes del inicio de la empresa se pagó fuera y va en los saldos iniciales. No se crea ni se
 * aprueba (P-1), y el inicio no se pone ni se mueve dejando planillas aprobadas antes (P-2).
 */
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
/** Semanas de marzo de 2026: la 1 va del 9 al 15; la 2, del 16 al 22. */
let aprobada: string;
let borradorViejo: string;

const ponerElInicio = (fecha: string) =>
  cuenta.propietario.put(`/api/empresas/${cuenta.empresaId}/carga-inicial`, { fechaDeInicio: fecha });

const crear = (desde: string, hasta: string) =>
  cuenta.propietario.post(RUTA_DE_PLANILLAS, { grupoDePagoId: escenario.grupoDePagoId, desde, hasta });

beforeAll(async () => {
  const modulos = ['terceros', 'planilla', 'contabilidad'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Antes del inicio', usuario: 'antesdelinicio', modulos });
  escenario = await prepararPlanilla(cuenta, { relacion: { fechaDeInicio: '2025-01-02' } });
  const misma = { clave: 'planilla.aprobacion.misma_persona', valor: true };
  await fijarVariableDePlanilla(entorno, cuenta.empresaId, misma);
  const semana = { escenario, semana: 1, aprobador: cuenta.propietario };
  aprobada = (await planillaAprobada(cuenta, semana)).planillaId;
  borradorViejo = (await crearPlanillaDeLaSemana(cuenta, escenario, 2)).id;
});

describe('fijar el inicio de la empresa con planillas aprobadas (P-2)', () => {
  it('la primera vez se rechaza si deja la aprobada antes, y dice cuántas son y cómo resolverlo', async () => {
    const respuesta = await ponerElInicio('2026-03-23');

    expect(respuesta.cuerpo.error).toMatchObject({ codigo: 'planillas_anteriores_al_inicio' });
    expect(respuesta.cuerpo.error.mensaje).toContain(
      'Hay 1 planilla aprobada que termina antes del 23/03/2026: llega hasta el 15/03/2026',
    );
  });

  it('se acepta la fecha que la aprobada cruza: los borradores no frenan', async () => {
    await fijarElInicioDeLaEmpresa(cuenta, '2026-03-11');
  });

  it('moverlo más allá de la aprobada se rechaza', async () => {
    expect((await ponerElInicio('2026-03-16')).cuerpo.error.codigo).toBe('planillas_anteriores_al_inicio');
  });
});

describe('el período terminado antes del inicio (P-1)', () => {
  it('no se crea, y el mensaje dice dónde va lo que se debe sin nombrar lo apagado', async () => {
    const respuesta = await crear('2026-03-02', '2026-03-08');

    expect(respuesta.cuerpo.error.codigo).toBe('planilla_anterior_al_inicio');
    expect(respuesta.cuerpo.error.mensaje).toContain('su contador los pone en la apertura.');
    expect(respuesta.cuerpo.error.mensaje).not.toContain('Bancos');
  });

  it('un borrador creado antes de mover el inicio no se aprueba', async () => {
    const novedades = fechasHabiles(2).map((fecha) => novedadDeDias(escenario, fecha));
    await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${borradorViejo}/novedades`, { novedades });
    const calculada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${borradorViejo}/calcular`, {});
    expect(calculada.estado, JSON.stringify(calculada.cuerpo)).toBe(200);
    const anulada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${aprobada}/anular`, {
      motivo: 'Se rehace desde el inicio nuevo',
    });
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    await fijarElInicioDeLaEmpresa(cuenta, '2026-03-23');

    const respuesta = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${borradorViejo}/aprobar`, {
      motivoBajoMinimo: 'Temporada baja',
    });

    expect(respuesta.cuerpo.error.codigo).toBe('planilla_anterior_al_inicio');
  });

  it('el período que cruza el inicio se sigue aceptando', async () => {
    await fijarElInicioDeLaEmpresa(cuenta, '2026-03-25');

    expect((await crear('2026-03-23', '2026-03-29')).estado).toBe(201);
  });
});
