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
  apagarElComplemento,
} from './planilla-planillas.soporte.js';
import { fijarVariableDePlanilla } from './planilla-pagos.soporte.js';
import {
  CONSTANCIA_DE_PRESTAMO,
  RUTA_DE_DESCUENTOS,
  crearDescuento,
  embargoDe,
  prestamoDe,
  recibosDe,
} from './planilla-descuentos.soporte.js';
import { altaDeTrabajador } from './planilla-trabajadores.soporte.js';

/** PL-8f: el finiquito retiene los embargos y el saldo de los anticipos, y aprobarlo cierra lo que corresponde. */
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let aprobador: ClienteApi;

const FIN = '2026-03-06';
const MOTIVO = { motivoBajoMinimo: 'Acuerdo de la finca por temporada baja' };
const FUENTE = 'Acuerdo de prueba finiquito descuentos';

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
    nombre: 'Finiquito descuentos',
    usuario: 'propietariofiniquitodesc',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta);
  await apagarElComplemento(entorno, cuenta);
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'De descuentos',
    permisos: [
      'planilla.planillas.ver',
      'planilla.planillas.aprobar',
      'planilla.montos.ver',
      'planilla.embargos.ver',
      'planilla.grupos-de-pago.ver-todos',
      'empresas.localidades.ver-todas',
    ],
  });
  await terminarYAprobarLaOrdinaria();
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = '${FUENTE}'`, []);
});

async function terminarYAprobarLaOrdinaria(): Promise<void> {
  const terminada = await cuenta.propietario.post(`/api/planilla/trabajadores/${escenario.trabajadorId}/terminar`, {
    confirmoSinInamovilidad: true,
    fechaDeFin: FIN,
    causaDeFin: 'fin_de_plazo_u_obra',
  });
  expect(terminada.estado, JSON.stringify(terminada.cuerpo)).toBe(200);
  const planilla = await crearPlanillaDeLaSemana(cuenta, escenario, 0);
  const fechas = ['2026-03-02', '2026-03-03', '2026-03-04', '2026-03-05', '2026-03-06'];
  const novedades = fechas.map((fecha) => novedadDeDias(escenario, fecha));
  await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/novedades`, { novedades });
  await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/calcular`, {});
  const aprobada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/aprobar`, MOTIVO);
  expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
}

const deuda = (cambios: Record<string, unknown> = {}) => ({
  trabajadorId: escenario.trabajadorId,
  clase: 'anticipo',
  forma: 'cuota',
  cuota: '10.00',
  montoTotal: '5000.00',
  fechaDeInicio: '2026-03-02',
  ...(cambios.clase === 'deuda_con_el_patrono' ? CONSTANCIA_DE_PRESTAMO : {}),
  ...cambios,
});

async function calcularFiniquito() {
  const creada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/finiquito`, {
    grupoDePagoId: escenario.grupoDePagoId,
    desde: FIN,
    hasta: FIN,
  });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  const calculada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${creada.cuerpo.id}/calcular`, {});
  expect(calculada.estado, JSON.stringify(calculada.cuerpo)).toBe(200);
  const [recibo] = await recibosDe(cuenta.propietario, creada.cuerpo.id);
  return { id: creada.cuerpo.id as string, recibo: recibo! };
}

const anularDescuento = (id: string) => anularParaCerrar(cuenta.propietario, id);
const anularFiniquito = (id: string) =>
  cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${id}/anular`, { motivo: 'Cierre de la prueba de descuentos' });
const descartarFiniquito = (id: string) => cuenta.propietario.delete(`${RUTA_DE_PLANILLAS}/${id}`);
const aprobar = (id: string) => aprobador.post(`${RUTA_DE_PLANILLAS}/${id}/aprobar`, MOTIVO);
const descuentoDe = async (id: string) => (await cuenta.propietario.get(`${RUTA_DE_DESCUENTOS}/${id}`)).cuerpo;
const linea = (recibo: Awaited<ReturnType<typeof calcularFiniquito>>['recibo'], descuentoId: string) =>
  recibo.lineas.find((l) => l.descuentoProgramadoId === descuentoId);

describe('finiquito con descuentos programados (PL-8f)', () => {
  it('retiene el embargo de alimentos, descuenta el anticipo con lo que queda y avisa lo pendiente', async () => {
    const alimentos = await crearDescuento(
      cuenta.propietario,
      embargoDe(escenario, { clase: 'embargo_alimentos', enLaLiquidacion: 'hasta_el_limite' }),
    );
    const adeudo = await crearDescuento(cuenta.propietario, deuda());

    const { id, recibo } = await calcularFiniquito();

    expect(linea(recibo, alimentos.id)).toMatchObject({ monto: '13.19', pendienteNoDescontado: '0.00' });
    expect(linea(recibo, adeudo.id)).toMatchObject({ monto: '13.18', pendienteNoDescontado: '4986.82' });
    // Trabajó lunes a viernes y se fue el viernes: su semana cuenta entera, no 5/7 (ENERO-1). Liquidación de Q133.31.
    expect(Number(recibo.neto)).toBe(106.94);
    const codigos = recibo.avisos.map(({ codigo }) => codigo);
    expect(codigos).toContain('embargo_activo_en_terminacion');
    expect(recibo.avisos.filter(({ codigo }) => codigo === 'embargo_activo_en_terminacion')).toMatchObject([
      { detalle: alimentos.id, expediente: expect.any(String) },
    ]);
    expect(codigos).toContain('saldo_de_deuda_sin_cubrir');
    await descartarFiniquito(id);
    await anularDescuento(alimentos.id);
    await anularDescuento(adeudo.id);
  });

  it('la deuda con el patrono solo toma la parte embargable: quien gana el mínimo no responde (CT art. 99)', async () => {
    const adeudo = await crearDescuento(cuenta.propietario, deuda({ clase: 'deuda_con_el_patrono' }));

    const { id, recibo } = await calcularFiniquito();

    expect(linea(recibo, adeudo.id)).toMatchObject({ monto: '0.00', pendienteNoDescontado: '5000.00' });
    expect(recibo.avisos).toContainEqual({
      codigo: 'saldo_de_deuda_sin_cubrir',
      detalle: adeudo.id,
      clase: 'deuda_con_el_patrono',
      causa: 'limite_legal',
    });
    await descartarFiniquito(id);
    await anularDescuento(adeudo.id);
  });

  it('sin reingreso, la deuda que se empieza a cobrar después entra, y cambiarla tras calcular bloquea', async () => {
    const adeudo = await crearDescuento(cuenta.propietario, deuda({ clase: 'deuda_con_el_patrono' }));
    const prestamo = await crearDescuento(cuenta.propietario, prestamoDe(escenario));
    // Como si se hubieran registrado antes de la baja con el cobro pospuesto: la API ya no deja hacerlo después.
    await comoPropietario(
      "update planilla.descuentos_programados set fecha_de_inicio = '2026-04-01' where id = any($1::uuid[])",
      [[adeudo.id, prestamo.id]],
    );
    const { id, recibo } = await calcularFiniquito();
    expect(linea(recibo, adeudo.id)).toBeDefined();
    expect(linea(recibo, prestamo.id)).toBeUndefined();
    await anularDescuento(adeudo.id);

    const rechazada = await aprobar(id);

    expect(rechazada.cuerpo.error?.codigo).toBe('descuentos_cambiados_despues_de_calcular');
    await descartarFiniquito(id);
    await anularDescuento(prestamo.id);
  });

  it('aprobarlo aplica las líneas, deja el embargo vigente (conservar) y anularlo no cambia nada', async () => {
    const embargo = await crearDescuento(
      cuenta.propietario,
      embargoDe(escenario, { clase: 'embargo_alimentos', enLaLiquidacion: 'hasta_el_limite', montoTotal: '9000.00' }),
    );
    const { id } = await calcularFiniquito();

    const aprobado = await aprobar(id);

    expect(aprobado.estado, JSON.stringify(aprobado.cuerpo)).toBe(200);
    expect(await descuentoDe(embargo.id)).toMatchObject({ estado: 'vigente', descontado: '13.19', terminadoPor: null });
    expect((await anularFiniquito(id)).estado).toBe(200);
    expect(await descuentoDe(embargo.id)).toMatchObject({ estado: 'vigente', descontado: '0.00' });
    await anularDescuento(embargo.id);
  });

  it('con «terminar», aprobar el finiquito termina el embargo con su auditoría y anularlo lo reabre', async () => {
    await fijarVariableDePlanilla(entorno, cuenta.empresaId, {
      clave: 'planilla.embargos.al_terminar_la_relacion',
      valor: 'terminar',
    });
    const embargo = await crearDescuento(
      cuenta.propietario,
      embargoDe(escenario, { clase: 'embargo_alimentos', enLaLiquidacion: 'hasta_el_limite', montoTotal: '9000.00' }),
    );
    const { id } = await calcularFiniquito();

    expect((await aprobar(id)).estado).toBe(200);

    expect(await descuentoDe(embargo.id)).toMatchObject({ estado: 'terminado', terminadoPor: 'fin_de_la_relacion' });
    const auditado = await comoPropietario<{ motivo: string }>(
      "select motivo from core.auditoria where recurso = 'planilla.descuentos' and accion = 'cerrar' and registro_id = $1",
      [embargo.id],
    );
    expect(auditado).toHaveLength(1);
    expect(auditado[0]!.motivo).toMatch(/^Fin de la relación laboral; finiquito N\.º \d+$/);

    expect((await anularFiniquito(id)).estado).toBe(200);
    expect(await descuentoDe(embargo.id)).toMatchObject({ estado: 'vigente', terminadoPor: null });
    await anularDescuento(embargo.id);
    await fijarVariableDePlanilla(entorno, cuenta.empresaId, {
      clave: 'planilla.embargos.al_terminar_la_relacion',
      valor: null,
    });
  });

  it('el embargo que el finiquito terminó con saldo por cubrir avisa al recontratar a la persona, y con otro vigente salen los dos', async () => {
    await fijarVariableDePlanilla(entorno, cuenta.empresaId, {
      clave: 'planilla.embargos.al_terminar_la_relacion',
      valor: 'terminar',
    });
    const embargo = await crearDescuento(
      cuenta.propietario,
      embargoDe(escenario, { clase: 'embargo_alimentos', enLaLiquidacion: 'hasta_el_limite', montoTotal: '9000.00' }),
    );
    const { id } = await calcularFiniquito();
    expect((await aprobar(id)).estado).toBe(200);
    expect(await descuentoDe(embargo.id)).toMatchObject({ estado: 'terminado', terminadoPor: 'fin_de_la_relacion' });

    const alta = altaDeTrabajador(escenario);
    const reingreso = await cuenta.propietario.post(`/api/planilla/trabajadores/${escenario.trabajadorId}/relaciones`, {
      relacion: { ...alta.relacion, fechaDeInicio: '2026-09-01', fechaDeFinEstimada: '2026-12-15' },
      condicion: alta.condicion,
    });

    expect(reingreso.estado, JSON.stringify(reingreso.cuerpo)).toBe(200);
    expect(reingreso.cuerpo.avisos).toContain('embargo_terminado_con_saldo_de_una_relacion_anterior');
    expect(reingreso.cuerpo.avisos).not.toContain('embargo_vigente_de_una_relacion_anterior');
    const otro = await cuenta.propietario.post(
      RUTA_DE_DESCUENTOS,
      embargoDe(escenario, { fechaDeInicio: '2026-05-02', expediente: '01234-2026-00002' }),
    );
    expect(otro.estado, JSON.stringify(otro.cuerpo)).toBe(201);
    const ficha = await cuenta.propietario.get(`/api/planilla/trabajadores/${escenario.trabajadorId}`);
    expect(ficha.cuerpo.avisos).toEqual(
      expect.arrayContaining([
        'embargo_vigente_de_una_relacion_anterior',
        'embargo_terminado_con_saldo_de_una_relacion_anterior',
      ]),
    );
    await anularDescuento(otro.cuerpo.id);
    await fijarVariableDePlanilla(entorno, cuenta.empresaId, {
      clave: 'planilla.embargos.al_terminar_la_relacion',
      valor: null,
    });
  });
});

/**
 * Cierre de un caso: la deuda con el patrono pide la causa. La condonación que deja anular lo entregado se descarta,
 * porque si no la pagaría el finiquito del caso siguiente (§37.18).
 */
async function anularParaCerrar(cliente: ClienteApi, id: string) {
  const ruta = `${RUTA_DE_DESCUENTOS}/${id}/anular`;
  let respuesta = await cliente.post(ruta, { motivo: 'Cierre de la prueba' });
  if (respuesta.cuerpo.error?.codigo === 'causa_de_anulacion_obligatoria')
    respuesta = await cliente.post(ruta, { motivo: 'Cierre de la prueba', causa: 'registro_por_error' });
  await comoPropietario(
    `update planilla.novedades set estado = 'anulada' where planilla_id is null and origen = 'descuentos'
       and documento_de_origen_id in (select id from planilla.condonaciones where descuento_id = $1)`,
    [id],
  );
  return respuesta;
}
