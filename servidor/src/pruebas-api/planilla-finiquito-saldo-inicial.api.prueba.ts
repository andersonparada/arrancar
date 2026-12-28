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

/**
 * §26.7: el finiquito de una relación anterior al sistema lee el saldo inicial que la empresa declaró: lo ya pagado del
 * aguinaldo, los días de vacaciones pendientes y las provisiones, y no avisa de historial incompleto.
 */
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let aprobador: ClienteApi;
let finiquitoId: string;

const FIN = '2026-03-06';
const FUENTE = 'Acuerdo de prueba finiquito con saldo inicial';
const BORRAR_CIFRA = `delete from planilla.parametros_legales where fuente = '${FUENTE}'`;
/** La condición ya tiene recibos y su disparador la protege: la prueba le quita los conceptos fijos saltándolo. */
const quitarConceptosDeLaCondicion = () =>
  comoPropietario(
    `begin; set local session_replication_role = replica;
     delete from planilla.conceptos_de_condicion where condicion_id in
       (select id from planilla.condiciones where relacion_id = '${escenario.relacionId}');
     commit;`,
    [],
  );

const MOTIVO = { motivoBajoMinimo: 'Acuerdo de la finca por temporada baja' };

afterAll(() => comoPropietario(BORRAR_CIFRA, []));

beforeAll(async () => {
  await comoPropietario(BORRAR_CIFRA, []);
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: FUENTE,
  });
  if (cifra.estado !== 201) throw new Error(`Cifra: ${cifra.estado} ${JSON.stringify(cifra.cuerpo)}`);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Finiquito saldo inicial',
    usuario: 'propietariofiniquitosaldo',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta, { relacion: { fechaDeInicio: '2025-06-02' } });
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'Saldo inicial',
    permisos: [
      'planilla.grupos-de-pago.ver-todos',
      'empresas.localidades.ver-todas',
      'planilla.planillas.ver',
      'planilla.planillas.aprobar',
      'planilla.montos.ver',
    ],
  });
});

const avisosDe = async (planillaId: string): Promise<string[]> => {
  const recibos = (await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${planillaId}/recibos`)).cuerpo;
  return recibos[0].avisos.map((aviso: { codigo: string }) => aviso.codigo);
};

describe('finiquito con el saldo inicial de la relación', () => {
  it('se carga el saldo al corte y se aprueba la ordinaria de la semana', async () => {
    const inicio = await cuenta.propietario.put(`/api/empresas/${cuenta.empresaId}/carga-inicial`, {
      fechaDeInicio: '2026-03-02',
    });
    expect(inicio.estado, JSON.stringify(inicio.cuerpo)).toBeLessThan(300);
    const saldo = await cuenta.propietario.post('/api/planilla/saldos-iniciales', {
      trabajadorId: escenario.trabajadorId,
      diasDeVacacionesPendientes: '8',
      diasGozadosACuenta: '3',
      aguinaldoPagadoDelPeriodo: '500.00',
      provisionAguinaldo: '300.00',
      provisionVacaciones: '200.00',
      diasSuspendidosDesdeDic: '4',
      aguinaldoPendienteEnCeroConfirmado: true,
      bono14PendienteEnCeroConfirmado: true,
    });
    expect(saldo.estado, JSON.stringify(saldo.cuerpo)).toBe(201);

    const planilla = await crearPlanillaDeLaSemana(cuenta, escenario, 0);
    const fechas = ['2026-03-02', '2026-03-03', '2026-03-04', '2026-03-05'];
    const suspension = { trabajadorId: escenario.trabajadorId, fecha: FIN, clase: 'ausencia', cantidad: '1' };
    await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/novedades`, {
      novedades: [
        ...fechas.map((fecha) => novedadDeDias(escenario, fecha)),
        // Sin cobertura: el primer día de una del IGSS lo paga el patrono (SUSP-1) y no contaría como suspendido.
        { ...suspension, motivoDeAusencia: 'suspension_sin_cobertura_igss' },
      ],
    });
    const calculada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/calcular`, {});
    expect(calculada.estado, JSON.stringify(calculada.cuerpo)).toBe(200);
    expect((await aprobador.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/aprobar`, MOTIVO)).estado).toBe(200);
  });

  it('el finiquito suma lo declarado: vacaciones pendientes, aguinaldo ya pagado y provisión', async () => {
    await quitarConceptosDeLaCondicion();
    const terminada = await cuenta.propietario.post(`/api/planilla/trabajadores/${escenario.trabajadorId}/terminar`, {
      confirmoSinInamovilidad: true,
      confirmoRenunciaEscritaYVoluntaria: true,
      fechaDeFin: FIN,
      causaDeFin: 'renuncia',
      constaPorEscrito: true,
    });
    expect(terminada.estado, JSON.stringify(terminada.cuerpo)).toBe(200);
    const creada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/finiquito`, {
      grupoDePagoId: escenario.grupoDePagoId,
      desde: FIN,
      hasta: FIN,
    });
    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
    finiquitoId = creada.cuerpo.id;
    const calculada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${finiquitoId}/calcular`, {});
    expect(calculada.estado, JSON.stringify(calculada.cuerpo)).toBe(200);

    const computos = await comoPropietario<{
      prestacion: string;
      periodo: string | null;
      monto: string;
      ya_pagado: string;
      pendientes: string | null;
      provisionado: string;
      saldo_al: string | null;
      gozados: string | null;
      a_cuenta: string | null;
    }>(
      `select c.prestacion, c.periodo_de_prestacion::text as periodo, c.monto::text, c.ya_pagado::text, c.dias_pendientes_iniciales::text as pendientes, c.provisionado::text,
              c.parametros->>'saldoInicialAl' as saldo_al, c.dias_gozados::text as gozados,
              c.parametros->>'diasACuentaDelSaldoInicial' as a_cuenta
         from planilla.computos_de_finiquito c join planilla.recibos r on r.id = c.recibo_id
        where r.planilla_id = $1 order by c.prestacion`,
      [finiquitoId],
    );
    const de = (prestacion: string) =>
      computos.find((c) => c.prestacion === prestacion && (c.periodo === null || c.periodo === '2025-12-01'));
    expect(de('aguinaldo')).toMatchObject({ ya_pagado: '500.00', saldo_al: '2026-03-01' });
    expect(Number(de('aguinaldo')?.provisionado)).toBeGreaterThanOrEqual(300);
    const cerrado = computos.find((c) => c.prestacion === 'aguinaldo' && c.periodo === '2024-12-01');
    expect(cerrado).toMatchObject({ monto: '0.00', saldo_al: '2026-03-01' });
    // Lo gozado por adelantado se resta del año en curso y no toca los pendientes (GOCE-0).
    const vacaciones = { pendientes: '8.00', saldo_al: '2026-03-01', gozados: '3.00', a_cuenta: '3.00' };
    expect(de('vacaciones')).toMatchObject(vacaciones);
    expect(Number(de('vacaciones')?.provisionado)).toBeGreaterThanOrEqual(200);
  });

  it('suma a la suspensión declarada la anotada después del corte y avisa de la que nadie declaró', async () => {
    const [aguinaldo] = await comoPropietario<{ dias: string }>(
      `select c.parametros->>'diasSuspendidos' as dias
         from planilla.computos_de_finiquito c join planilla.recibos r on r.id = c.recibo_id
        where r.planilla_id = $1 and c.prestacion = 'aguinaldo' and c.periodo_de_prestacion = '2025-12-01'`,
      [finiquitoId],
    );

    expect(aguinaldo?.dias).toBe('5');
    expect(await avisosDe(finiquitoId)).toContain('dias_suspendidos_sin_declarar');
  });

  it('con el saldo no sale el aviso de historial incompleto', async () => {
    expect(await avisosDe(finiquitoId)).not.toContain('sin_historial_completo');
  });
});
