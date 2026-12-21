import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import { altaDeTrabajador, nuevaPersona } from './planilla-trabajadores.soporte.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let porFechaId: string;
let porFecha2Id: string;
let porHechoId: string;

const RUTA = '/api/planilla/trabajadores';
const FECHA_PACTADA = '2026-06-30';

const contrato = (cambios: Record<string, unknown>) => ({
  tipoDeContrato: 'plazo_fijo',
  fechaDeFinEstimada: FECHA_PACTADA,
  ...cambios,
});

async function altaCon(relacion: Record<string, unknown>): Promise<string> {
  const persona = await nuevaPersona(cuenta);
  const alta = await cuenta.propietario.post(
    RUTA,
    altaDeTrabajador({ ...escenario, terceroId: persona }, { relacion }),
  );
  if (alta.estado !== 201) throw new Error(`Alta: ${alta.estado} ${JSON.stringify(alta.cuerpo)}`);
  return alta.cuerpo.trabajador.id as string;
}

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Terminacion del plazo',
    usuario: 'propietarioterminaplazo',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta);
  porFechaId = await altaCon(contrato({ modalidadDelPlazo: 'fecha' }));
  porFecha2Id = await altaCon(contrato({ modalidadDelPlazo: 'fecha' }));
  porHechoId = await altaCon(
    contrato({ modalidadDelPlazo: 'hecho', descripcionDelHecho: 'Fin de la cosecha de tabaco 2026' }),
  );
});

const enLote = (cuerpo: Record<string, unknown>, ids: string[]) =>
  cuenta.propietario.post(`${RUTA}/terminar-en-lote`, {
    trabajadorIds: ids,
    fechaDeFin: '2026-05-15',
    confirmoSinInamovilidad: true,
    confirmoRenunciaEscritaYVoluntaria: true,
    ...cuerpo,
  });

describe('fin de plazo u obra antes de la fecha pactada (CT arts. 25 b y 84)', () => {
  it('una terminación individual con modalidad fecha se rechaza, y con otra causa pasa', async () => {
    const cuerpo = {
      fechaDeFin: '2026-05-15',
      confirmoSinInamovilidad: true,
      confirmoRenunciaEscritaYVoluntaria: true,
    };
    const rechazada = await cuenta.propietario.post(`${RUTA}/${porFechaId}/terminar`, {
      ...cuerpo,
      causaDeFin: 'fin_de_plazo_u_obra',
    });
    expect(rechazada.estado).toBe(422);
    expect(rechazada.cuerpo.error.codigo).toBe('causa_no_corresponde_al_contrato');
    const otra = await cuenta.propietario.post(`${RUTA}/${porFechaId}/terminar`, {
      ...cuerpo,
      causaDeFin: 'mutuo_acuerdo',
      constaPorEscrito: true,
    });
    expect(otra.estado, JSON.stringify(otra.cuerpo)).toBe(200);
  });

  it('el lote lista a quien no calza y no toca a nadie; el contrato por hecho pasa', async () => {
    const rechazado = await enLote({}, [porFecha2Id, porHechoId]);
    expect(rechazado.estado).toBe(422);
    expect(rechazado.cuerpo.error.codigo).toBe('causa_no_corresponde_al_contrato');
    expect(rechazado.cuerpo.error.detalles.trabajadores).toEqual([porFecha2Id]);
    const soloElHecho = await enLote({}, [porHechoId]);
    expect(soloElHecho.estado, JSON.stringify(soloElHecho.cuerpo)).toBe(200);
    expect(soloElHecho.cuerpo.terminadas).toEqual([porHechoId]);
  });

  it('al lote se le pone otra causa a quien no calza', async () => {
    const ok = await enLote({ causasPorTrabajador: { [porFecha2Id]: 'despido_injustificado' } }, [porFecha2Id]);
    expect(ok.estado, JSON.stringify(ok.cuerpo)).toBe(200);
    expect(ok.cuerpo.terminadas).toEqual([porFecha2Id]);
  });
});

describe('terminar pasada la fecha pactada', () => {
  it('avisa que se tiene por indefinido (CT art. 26)', async () => {
    const id = await altaCon(contrato({ modalidadDelPlazo: 'fecha', fechaDeFinEstimada: '2026-04-30' }));
    const respuesta = await cuenta.propietario.post(`${RUTA}/${id}/terminar`, {
      fechaDeFin: '2026-05-15',
      causaDeFin: 'fin_de_plazo_u_obra',
      confirmoSinInamovilidad: true,
      confirmoRenunciaEscritaYVoluntaria: true,
    });
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo.avisosDeLaTerminacion).toContain('posible_contrato_indefinido');
  });
});
