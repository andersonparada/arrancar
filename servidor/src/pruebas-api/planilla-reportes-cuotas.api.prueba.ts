/**
 * PL-12, cuadre del contador en la contingencia y los saldos: las cuotas de quien no tiene IGSS, la provisión de cuotas
 * omitidas (C16), el finiquito aprobado sin pagar, los avisos que dejaron los recibos y los saldos de provisiones.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { fijarVariableDePlanilla } from './planilla-pagos.soporte.js';
import { RUTA_DE_PLANILLAS, prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import {
  PERIODO_DE_CONTINGENCIA,
  RUTA_DE_CONTINGENCIA,
  aprobarSemana,
  cuotasAMano,
  terminarPersona,
} from './planilla-reportes-contingencia.soporte.js';

const entorno = usarEntornoApi();
const FUENTE = 'Acuerdo de prueba de cuotas omitidas';
const RUTA = '/api/planilla/reportes';
const MOTIVO = { motivoBajoMinimo: 'Acuerdo de la finca por temporada baja' };
const FIN = '2026-03-06';

interface Fila {
  aviso: string;
  trabajador: string | null;
  monto: string | null;
}

let cuenta: CuentaDePrueba;
let aprobador: ClienteApi;
let sinIgss: EscenarioDePlanilla;
let finiquitado: EscenarioDePlanilla;
let nombreSinIgss: string;
let nombreFiniquitado: string;

beforeAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = $1`, [FUENTE]);
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: FUENTE,
  });
  if (cifra.estado !== 201) throw new Error(`Cifra: ${cifra.estado} ${JSON.stringify(cifra.cuerpo)}`);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Cuotas omitidas',
    usuario: 'propietariocuotasomitidas',
    modulos: ['terceros', 'planilla'],
  });
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'De cuotas',
    permisos: [
      'planilla.planillas.ver',
      'planilla.planillas.aprobar',
      'planilla.montos.ver',
      'planilla.grupos-de-pago.ver-todos',
      'empresas.localidades.ver-todas',
    ],
  });
  sinIgss = await prepararPlanilla(cuenta);
  finiquitado = await prepararPlanilla(cuenta);
  nombreSinIgss = await nombreDe(sinIgss.terceroId);
  nombreFiniquitado = await nombreDe(finiquitado.terceroId);
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = $1`, [FUENTE]);
});

async function nombreDe(terceroId: string): Promise<string> {
  const [fila] = await comoPropietario<{ nombre: string }>(
    `select nombre_mostrar as nombre from terceros.terceros where id = $1`,
    [terceroId],
  );
  return fila!.nombre;
}

const contingencia = async (): Promise<Fila[]> =>
  (await cuenta.propietario.get(`${RUTA_DE_CONTINGENCIA}${PERIODO_DE_CONTINGENCIA}`)).cuerpo.filas as Fila[];
const filaDe = (filas: Fila[], nombre: string, aviso: string) =>
  filas.find((fila) => fila.trabajador === nombre && fila.aviso === aviso);
const centavos = (monto: string | null) => Math.round(Number(monto) * 100);

/** Las bases de seguridad social, en centavos, de los recibos vigentes de la persona. */
async function basesDe(trabajadorId: string): Promise<number[]> {
  const filas = await comoPropietario<{ base: string }>(
    `select (base_seguridad_social * 100)::bigint::text as base from planilla.recibos where trabajador_id = $1 and vigente`,
    [trabajadorId],
  );
  return filas.map(({ base }) => Number(base));
}

describe('cuotas omitidas de quien no tiene IGSS', () => {
  it('dan lo mismo que un cálculo a mano con las tasas vigentes; la empresa sin inscribir aparece aparte', async () => {
    await aprobarSemana(cuenta, { escenario: sinIgss, semana: 0, aprobador });
    const bases = await basesDe(sinIgss.trabajadorId);
    const filas = await contingencia();

    expect(bases.length).toBe(1);
    expect(bases[0]).toBeGreaterThan(0);
    expect(centavos(filaDe(filas, nombreSinIgss, 'trabajador_sin_igss')!.monto)).toBe(cuotasAMano(bases[0]!));
    expect(filas.some(({ aviso }) => aviso === 'empresa_no_inscrita')).toBe(true);
    expect(filas.some(({ aviso }) => aviso === 'provision_de_cuotas_omitidas')).toBe(false);
  });

  it('si la empresa eligió provisionar, la provisión de los recibos nuevos sale en la contingencia', async () => {
    await fijarVariableDePlanilla(entorno, cuenta.empresaId, {
      clave: 'planilla.contingencia.cuotas_omitidas',
      valor: 'provisionar',
    });
    await aprobarSemana(cuenta, { escenario: sinIgss, semana: 1, aprobador });
    const [bases, lineas] = [
      await basesDe(sinIgss.trabajadorId),
      await comoPropietario<{ monto: string }>(
        `select (sum(l.monto) * 100)::bigint::text as monto from planilla.lineas_de_recibo l
           join planilla.recibos r on r.id = l.recibo_id
          where r.trabajador_id = $1 and l.naturaleza = 'provision_cuotas_omitidas'`,
        [sinIgss.trabajadorId],
      ),
    ];
    const filas = await contingencia();
    const provision = filaDe(filas, nombreSinIgss, 'provision_de_cuotas_omitidas');

    expect(Number(lineas[0]!.monto)).toBe(cuotasAMano(bases[1]!));
    expect(centavos(provision!.monto)).toBe(Number(lineas[0]!.monto));
    expect(centavos(filaDe(filas, nombreSinIgss, 'trabajador_sin_igss')!.monto)).toBe(
      bases.reduce((suma, base) => suma + cuotasAMano(base), 0),
    );
  });
});

describe('finiquito aprobado sin pagar y avisos de los recibos', () => {
  let finiquitoId: string;

  it('el finiquito aprobado sin pagar sigue saliendo', async () => {
    await terminarPersona(cuenta, {
      persona: { trabajadorId: finiquitado.trabajadorId, nombre: nombreFiniquitado },
      fechaDeFin: FIN,
      causaDeFin: 'fin_de_plazo_u_obra',
    });
    await aprobarSemana(cuenta, { escenario: finiquitado, semana: 0, aprobador });
    const creada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/finiquito`, {
      grupoDePagoId: finiquitado.grupoDePagoId,
      desde: FIN,
      hasta: FIN,
    });
    finiquitoId = creada.cuerpo.id as string;
    expect((await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${finiquitoId}/calcular`, {})).estado).toBe(200);
    expect((await aprobador.post(`${RUTA_DE_PLANILLAS}/${finiquitoId}/aprobar`, MOTIVO)).estado).toBe(200);
    await comoPropietario(
      `set session_replication_role = replica;
       update planilla.planillas set aprobada_en = '2026-12-01T18:00:00Z' where id = '${finiquitoId}'`,
      [],
    );
    const filas = await contingencia();

    expect(filaDe(filas, nombreFiniquitado, 'finiquito_sin_pagar')).toBeDefined();
    expect(filaDe(filas, nombreFiniquitado, 'relacion_terminada_sin_finiquito')).toBeUndefined();
  });

  it('los avisos que el cálculo guardó en el recibo salen tal cual, sin repetir la regla', async () => {
    const avisos = [
      'periodo_anterior_sin_historial',
      'prestaciones_fuera_de_este_documento',
      'saldo_de_deuda_sin_cubrir',
    ];
    await comoPropietario(
      `set session_replication_role = replica;
       update planilla.recibos set avisos = '${JSON.stringify(avisos.map((codigo) => ({ codigo, detalle: null })))}'::jsonb
        where planilla_id = '${finiquitoId}'`,
      [],
    );
    const filas = await contingencia();

    for (const aviso of ['periodo_anterior_sin_historial', 'prestaciones_excluidas', 'saldo_de_deuda_sin_cubrir']) {
      expect(filaDe(filas, nombreFiniquitado, aviso), aviso).toBeDefined();
    }
  });

  it('con el recibo sin pago que hacer, el finiquito queda liquidado y deja de salir', async () => {
    await comoPropietario(
      `set session_replication_role = replica;
       update planilla.recibos set estado_de_pago = 'sin_pago' where planilla_id = '${finiquitoId}'`,
      [],
    );
    const filas = await contingencia();

    expect(filaDe(filas, nombreFiniquitado, 'finiquito_sin_pagar')).toBeUndefined();
    expect(filaDe(filas, nombreFiniquitado, 'relacion_terminada_sin_finiquito')).toBeUndefined();
  });
});

describe('saldos de provisiones', () => {
  it('saldo inicial más lo provisionado menos lo pagado da el saldo final', async () => {
    await comoPropietario(
      `set session_replication_role = replica;
       insert into planilla.saldos_iniciales (empresa_id, trabajador_id, relacion_id, localidad_id, grupo_de_pago_id,
          fecha_de_corte, provision_aguinaldo, provision_bono14, provision_vacaciones, provision_indemnizacion)
       select empresa_id, trabajador_id, id, localidad_id, grupo_de_pago_id, '2026-02-28', 100, 200, 300, 400
         from planilla.relaciones_laborales where trabajador_id = '${sinIgss.trabajadorId}'`,
      [],
    );
    const respuesta = await cuenta.propietario.get(`${RUTA}/saldos-de-provisiones?desde=2026-01-01&hasta=2026-12-31`);
    const fila = (respuesta.cuerpo.filas as Array<Record<string, string>>).find(
      ({ trabajador }) => trabajador === nombreSinIgss,
    )!;
    const [suma] = await comoPropietario<{ aguinaldo: string; inicial: string; pagado: string }>(
      `select coalesce(sum(l.monto) filter (where l.naturaleza = 'provision_aguinaldo'), 0)::text as aguinaldo,
              coalesce((select sum(provision_aguinaldo) from planilla.saldos_iniciales where trabajador_id = $1), 0)::text as inicial,
              coalesce(sum(l.monto) filter (where l.naturaleza = 'aguinaldo'), 0)::text as pagado
         from planilla.lineas_de_recibo l join planilla.recibos r on r.id = l.recibo_id
        where r.trabajador_id = $1 and r.vigente`,
      [sinIgss.trabajadorId],
    );

    expect(centavos(suma!.inicial)).toBe(10_000);
    expect(centavos(fila['aguinaldo']!)).toBe(
      centavos(suma!.inicial) + centavos(suma!.aguinaldo) - centavos(suma!.pagado),
    );
  });
});
