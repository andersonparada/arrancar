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
import { altaDeTrabajador, nuevaPersona } from './planilla-trabajadores.soporte.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let aprobador: ClienteApi;

const RUTA_DE_TRABAJADORES = '/api/planilla/trabajadores';
const FIN = '2026-03-06';
const MOTIVO = { motivoBajoMinimo: 'Acuerdo de la finca por temporada baja' };
const FUENTE = 'Acuerdo de prueba finiquito correcciones';
const AVISO = 'terminacion_con_posible_inamovilidad';

const marcarComoMadre = (trabajadorId: string) =>
  comoPropietario(`update planilla.trabajadores set sexo = 'F', es_madre = true where id = $1`, [trabajadorId]);

beforeAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = '${FUENTE}'`, []);
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: FUENTE,
  });
  if (cifra.estado !== 201) throw new Error(`Cifra: ${cifra.estado} ${JSON.stringify(cifra.cuerpo)}`);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Finiquito correcciones',
    usuario: 'propietariofiniquitocorr',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta);
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'De correcciones',
    permisos: [
      'planilla.planillas.ver',
      'planilla.planillas.aprobar',
      'planilla.montos.ver',
      'planilla.grupos-de-pago.ver-todos',
      'empresas.localidades.ver-todas',
    ],
  });
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = '${FUENTE}'`, []);
});

async function aprobarLaOrdinaria(): Promise<void> {
  const planilla = await crearPlanillaDeLaSemana(cuenta, escenario, 0);
  const fechas = ['2026-03-02', '2026-03-03', '2026-03-04', '2026-03-05', '2026-03-06'];
  const novedades = fechas.map((fecha) => novedadDeDias(escenario, fecha));
  await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/novedades`, { novedades });
  await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/calcular`, {});
  const aprobada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/aprobar`, MOTIVO);
  expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
}

describe('finiquito: avisos de la terminación de una madre (P-44)', () => {
  it('el lote devuelve el aviso por persona y solo de quien tiene es_madre', async () => {
    const persona = await nuevaPersona(cuenta);
    const alta = await cuenta.propietario.post(
      RUTA_DE_TRABAJADORES,
      altaDeTrabajador(
        { ...escenario, terceroId: persona },
        { relacion: { tipoDeContrato: 'indefinido', fechaDeFinEstimada: null } },
      ),
    );
    expect(alta.estado, JSON.stringify(alta.cuerpo)).toBe(201);
    const madreId: string = alta.cuerpo.trabajador.id;
    await marcarComoMadre(madreId);

    const lote = await cuenta.propietario.post(`${RUTA_DE_TRABAJADORES}/terminar-en-lote`, {
      trabajadorIds: [madreId],
      fechaDeFin: '2026-03-07',
      causaDeFin: 'despido_injustificado',
      confirmoSinInamovilidad: true,
      confirmoRenunciaEscritaYVoluntaria: true,
    });

    expect(lote.estado, JSON.stringify(lote.cuerpo)).toBe(200);
    expect(lote.cuerpo.avisos).toEqual([{ trabajadorId: madreId, codigo: AVISO }]);
  });

  it('la terminación individual y el recibo de finiquito llevan el aviso, y un finiquito aprobado abona a otro de la cadena', async () => {
    await marcarComoMadre(escenario.trabajadorId);
    const terminada = await cuenta.propietario.post(`${RUTA_DE_TRABAJADORES}/${escenario.trabajadorId}/terminar`, {
      confirmoSinInamovilidad: true,
      confirmoRenunciaEscritaYVoluntaria: true,
      fechaDeFin: FIN,
      causaDeFin: 'fin_de_plazo_u_obra',
    });
    expect(terminada.cuerpo.avisosDeLaTerminacion, JSON.stringify(terminada.cuerpo)).toEqual([AVISO]);

    await aprobarLaOrdinaria();
    const finiquito = (
      await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/finiquito`, {
        grupoDePagoId: escenario.grupoDePagoId,
        desde: FIN,
        hasta: FIN,
      })
    ).cuerpo;
    await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${finiquito.id}/calcular`, {});
    const recibos = (await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${finiquito.id}/recibos`)).cuerpo;
    expect(recibos[0].avisos.map(({ codigo }: { codigo: string }) => codigo)).toContain(AVISO);
    expect((await aprobador.post(`${RUTA_DE_PLANILLAS}/${finiquito.id}/aprobar`, MOTIVO)).estado).toBe(200);

    const filas = await comoPropietario<{ cantidad: string; pagados: string }>(
      `select p.cantidad::text,
              (select c.parametros->>'diasPagados' from planilla.computos_de_finiquito c
                where c.prestacion = 'vacaciones'
                  and c.recibo_id = (select id from planilla.recibos where planilla_id = $1 limit 1)) as pagados
         from (select set_config('app.empresa_id', $3, true)) ajuste,
              planilla.prestaciones_para_finiquito($2::uuid, array[$4::uuid]) p
        where p.naturaleza = 'vacaciones_compensadas'`,
      [finiquito.id, '00000000-0000-0000-0000-000000000000', cuenta.empresaId, escenario.trabajadorId],
    );
    expect(filas).toHaveLength(1);
    expect(Number(filas[0]!.cantidad)).toBeGreaterThan(0);
    expect(Number(filas[0]!.cantidad)).toBe(Number(filas[0]!.pagados));
  });
});
