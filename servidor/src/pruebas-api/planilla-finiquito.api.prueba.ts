import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  RUTA_DE_PLANILLAS,
  crearPlanillaDeLaSemana,
  novedadDeDias,
  prepararPlanilla,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let aprobador: ClienteApi;

const RUTA_DE_TRABAJADORES = '/api/planilla/trabajadores';
const FIN = '2026-03-06';
const MOTIVO = { motivoBajoMinimo: 'Acuerdo de la finca por temporada baja' };

const BORRAR_CIFRA = `delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba finiquito'`;

beforeAll(async () => {
  await comoPropietario(BORRAR_CIFRA, []);
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: 'Acuerdo de prueba finiquito',
  });
  if (cifra.estado !== 201) throw new Error(`Cifra: ${cifra.estado} ${JSON.stringify(cifra.cuerpo)}`);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Finiquito',
    usuario: 'propietariofiniquito',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta);
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'De finiquito',
    permisos: [
      'planilla.planillas.ver',
      'planilla.planillas.aprobar',
      'planilla.planillas.anular',
      'planilla.montos.ver',
      'planilla.grupos-de-pago.ver-todos',
      'empresas.localidades.ver-todas',
    ],
  });
});

/** La semana del 2 al 8 de marzo con cinco jornales, calculada y aprobada. */
async function aprobarLaOrdinaria(): Promise<void> {
  const planilla = await crearPlanillaDeLaSemana(cuenta, escenario, 0);
  const fechas = ['2026-03-02', '2026-03-03', '2026-03-04', '2026-03-05', '2026-03-06'];
  const novedades = fechas.map((fecha) => novedadDeDias(escenario, fecha));
  await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/novedades`, { novedades });
  const calculo = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/calcular`, {});
  expect(calculo.estado, JSON.stringify(calculo.cuerpo)).toBe(200);
  const aprobada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/aprobar`, MOTIVO);
  expect(aprobada.cuerpo).toMatchObject({});
  expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
}

const terminar = () =>
  cuenta.propietario.post(`${RUTA_DE_TRABAJADORES}/${escenario.trabajadorId}/terminar`, {
    confirmoSinInamovilidad: true,
    confirmoRenunciaEscritaYVoluntaria: true,
    fechaDeFin: FIN,
    causaDeFin: 'fin_de_plazo_u_obra',
  });

const crearFiniquito = () =>
  cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/finiquito`, {
    grupoDePagoId: escenario.grupoDePagoId,
    desde: FIN,
    hasta: FIN,
  });

afterAll(async () => {
  await comoPropietario(BORRAR_CIFRA, []);
});

describe('finiquito por API', () => {
  it('liquida a quien terminó una vez aprobada la ordinaria de su semana, y protege la relación', async () => {
    await terminar();
    const sinOrdinaria = await crearFiniquito();
    expect(sinOrdinaria.estado).toBe(201);
    const bloqueada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${sinOrdinaria.cuerpo.id}/calcular`, {});
    expect(bloqueada.estado).toBe(422);
    expect(bloqueada.cuerpo.error.codigo).toBe('finiquito_con_salarios_pendientes');
    await cuenta.propietario.delete(`${RUTA_DE_PLANILLAS}/${sinOrdinaria.cuerpo.id}`);

    await aprobarLaOrdinaria();
    const finiquito = (await crearFiniquito()).cuerpo;
    const calculada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${finiquito.id}/calcular`, {});

    expect(calculada.estado).toBe(200);
    expect(calculada.cuerpo.planilla).toMatchObject({ tipo: 'finiquito', estado: 'calculada' });
    const recibos = (await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${finiquito.id}/recibos`)).cuerpo;
    expect(recibos).toHaveLength(1);
    const [fila] = await comoPropietario<{ periodo_desde: string; periodo_hasta: string; computos: string }>(
      `select r.periodo_desde::text, r.periodo_hasta::text,
              (select count(*) from planilla.computos_de_finiquito c where c.recibo_id = r.id)::text as computos
         from planilla.recibos r where r.planilla_id = $1`,
      [finiquito.id],
    );
    expect(fila).toMatchObject({ periodo_desde: FIN, periodo_hasta: FIN });
    expect(Number(fila!.computos)).toBeGreaterThan(0);
    const aprobada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${finiquito.id}/aprobar`, MOTIVO);
    expect(aprobada.estado).toBe(200);

    const cambio = comoPropietario(
      `update planilla.relaciones_laborales set fecha_de_fin = null, causa_de_fin = null where id = $1`,
      [escenario.relacionId],
    );
    await expect(cambio).rejects.toThrow('relacion_con_finiquito');
    const anulada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${finiquito.id}/anular`, { motivo: 'Error de fecha' });
    expect(anulada.estado).toBe(200);
    await expect(
      comoPropietario(`update planilla.relaciones_laborales set causa_de_fin = 'renuncia' where id = $1`, [
        escenario.relacionId,
      ]),
    ).resolves.toBeDefined();
  });

  it('terminar en lote exige confirmar la inamovilidad y es idempotente', async () => {
    const sinConfirmar = await cuenta.propietario.post(`${RUTA_DE_TRABAJADORES}/terminar-en-lote`, {
      trabajadorIds: [escenario.trabajadorId],
      fechaDeFin: FIN,
    });
    expect(sinConfirmar.estado).toBe(400);

    const lote = await cuenta.propietario.post(`${RUTA_DE_TRABAJADORES}/terminar-en-lote`, {
      trabajadorIds: [escenario.trabajadorId],
      fechaDeFin: FIN,
      confirmoSinInamovilidad: true,
      confirmoRenunciaEscritaYVoluntaria: true,
    });
    expect(lote.estado).toBe(200);
    expect(lote.cuerpo.terminadas.length + lote.cuerpo.yaTerminadas.length).toBe(1);
  });
});
