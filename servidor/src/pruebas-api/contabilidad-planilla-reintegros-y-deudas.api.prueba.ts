/**
 * PL-8d, revisión (diseño de Planilla §37.15): de punta a punta. El reintegro que paga una planilla aprobada, con su partida y
 * su reserva; el libro de salarios; la deuda por daños condonada o anulada por error; la condonación al bajar el monto; todo
 * abono con su hecho contable (A6); y la cuota laboral asumida, que cuadra entre reporte, declaración y Contabilidad.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { comoAplicacion } from './soporte/consultas-de-aplicacion.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { crearCuentaDeDetalle, saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { autorizarDevolucion, crearAutorizador } from './soporte/devolucion-de-embargo.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearTerceroDePrueba } from './soporte/escenario-de-contratos.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { prepararContabilidadDePlanilla, type ContabilidadDePlanilla } from './contabilidad-planilla.soporte.js';
import { afiliadoConSueldoMensual, inscribirEnElIgss, planillaDeMarzo } from './planilla-declaraciones.soporte.js';
import { semana } from './planilla-planillas.soporte.js';
import {
  RUTA_DE_DESCUENTOS as RUTA,
  crearDescuento,
  embargoDe,
  planillaConDias,
  prestamoDe,
  recibosDe,
} from './planilla-descuentos.soporte.js';

const entorno = usarEntornoApi();
const FUENTE = 'Acuerdo de reintegros y deudas';
const BORRAR_CIFRA = `delete from planilla.parametros_legales where fuente = '${FUENTE}'`;
const MOTIVO = 'Se corrige lo que se registró';
const DANOS = { subtipoDeDeuda: 'danos', constanciaTipo: 'aceptacion_escrita', constanciaNumero: 'D-1' };

let contabilidad: ContabilidadDePlanilla;
let lector: ClienteApi;
let recuperacion: string;

afterAll(async () => {
  await comoPropietario(BORRAR_CIFRA, []);
});

beforeAll(async () => {
  await comoPropietario(BORRAR_CIFRA, []);
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: FUENTE,
  });
  if (cifra.estado !== 201) throw new Error(`Cifra: ${cifra.estado} ${JSON.stringify(cifra.cuerpo)}`);
  contabilidad = await prepararContabilidadDePlanilla(entorno, {
    nombre: 'Reintegros contables',
    usuario: 'reintegroscont',
  });
  const { cuenta, enlazar, cuentas } = contabilidad;
  await enlazar('prestamos_y_deudas_de_empleados', null, cuentas.deudas);
  recuperacion = await crearCuentaDeDetalle(cuenta.propietario, {
    codigo: '2.2',
    nombre: 'Recuperación de daños',
    resultados: true,
  });
  await enlazar('recuperacion_de_danos', null, recuperacion);
  lector = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Lector',
    apellidos: 'De reintegros',
    permisos: [
      'planilla.planillas.ver',
      'planilla.grupos-de-pago.ver-todos',
      'empresas.localidades.ver-todas',
      'planilla.montos.ver',
      'planilla.reportes.ver',
    ],
  });
});

const semanaDe = (fecha: string) => Math.floor((Date.parse(fecha) - Date.UTC(2026, 2, 2)) / (7 * 86_400_000));

async function calcular(planillaId: string): Promise<void> {
  const respuesta = await contabilidad.cuenta.propietario.post(`/api/planilla/planillas/${planillaId}/calcular`, {});
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
}

async function aprobar(planillaId: string): Promise<void> {
  const respuesta = await contabilidad.aprobador.post(`/api/planilla/planillas/${planillaId}/aprobar`, {
    motivoBajoMinimo: 'Acuerdo de la finca por temporada baja',
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
}

const pedir = async (ruta: string, cuerpo: unknown) => {
  const respuesta = await contabilidad.cuenta.propietario.post(ruta, cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);
  return respuesta.cuerpo;
};

const editar = async (id: string, cuerpo: unknown) => {
  const respuesta = await contabilidad.cuenta.propietario.put(`${RUTA}/${id}`, cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
};

const deudaDe = (cambios: Record<string, unknown> = {}) =>
  prestamoDe(contabilidad.escenario, {
    clase: 'deuda_con_el_patrono',
    cuota: '20.00',
    montoTotal: '200.00',
    ...cambios,
  });

const contar = async (sql: string, parametros: unknown[]) =>
  Number((await comoPropietario<{ n: string }>(sql, parametros))[0]!.n);

const PARTIDAS_DE = `select count(*)::text as n from contabilidad.partidas
                      where origen_modulo = $1 and origen_documento_id = $2`;

describe('la deuda por daños', () => {
  it('anulada por error, con un aumento previo, deja en cero la recuperación y el auxiliar, sin condonar', async () => {
    const { cuentas } = contabilidad;
    const deudas = await saldoDeLaCuenta(cuentas.deudas);
    const ingresos = await saldoDeLaCuenta(recuperacion);
    const { id } = await crearDescuento(contabilidad.cuenta.propietario, deudaDe(DANOS));
    await editar(id, deudaDe({ ...DANOS, montoTotal: '300.00', motivo: MOTIVO }));
    expect(await saldoDeLaCuenta(cuentas.deudas)).toBe(deudas + 30_000);

    await pedir(`${RUTA}/${id}/anular`, { motivo: MOTIVO, causa: 'registro_por_error' });

    expect(await saldoDeLaCuenta(cuentas.deudas)).toBe(deudas);
    expect(await saldoDeLaCuenta(recuperacion)).toBe(ingresos);
    expect(await contar('select count(*)::text as n from planilla.condonaciones where descuento_id = $1', [id])).toBe(
      0,
    );
    expect(
      await contar(
        `select count(*)::text as n from planilla.novedades where empresa_id = $1 and origen = 'descuentos'`,
        [contabilidad.cuenta.empresaId],
      ),
    ).toBe(0);
  });

  it('condonada con `solo_avisar` no crea novedad ni partida', async () => {
    const { id } = await crearDescuento(contabilidad.cuenta.propietario, deudaDe(DANOS));
    const partidas = await contar('select count(*)::text as n from contabilidad.partidas where empresa_id = $1', [
      contabilidad.cuenta.empresaId,
    ]);

    await pedir(`${RUTA}/${id}/terminar`, { motivo: 'Se le perdona el daño completo' });

    const [fila] = await comoPropietario<{ tratamiento: string; novedad_id: string | null }>(
      'select tratamiento, novedad_id from planilla.condonaciones where descuento_id = $1',
      [id],
    );
    expect(fila).toEqual({ tratamiento: 'solo_avisar', novedad_id: null });
    expect(
      await contar('select count(*)::text as n from contabilidad.partidas where empresa_id = $1', [
        contabilidad.cuenta.empresaId,
      ]),
    ).toBe(partidas);
  });
});

describe('el reintegro pagado en una planilla aprobada', () => {
  it('sale en la partida y en el neto completo, con la reserva del embargo, y el libro no lo trata como salario', async () => {
    const { cuenta, escenario, cuentas, cuentaBancariaId } = contabilidad;
    const juzgado = await crearTerceroDePrueba(cuenta.propietario, 'Juzgado del reintegro en planilla');
    const embargo = await crearDescuento(
      cuenta.propietario,
      embargoDe(escenario, { beneficiarioTerceroId: juzgado, expediente: 'R-2-2026', cuota: '30.00' }),
    );
    const prestamo = await crearDescuento(
      cuenta.propietario,
      prestamoDe(escenario, { cuota: '300.00', montoTotal: '900.00' }),
    );
    const rebajada = await crearDescuento(cuenta.propietario, deudaDe({ cuota: '20.00' }));
    const abonada = await crearDescuento(cuenta.propietario, deudaDe({ cuota: '10.00' }));
    await pedir(`${RUTA}/${abonada.id}/abonos`, {
      monto: '50.00',
      cuentaBancariaId,
      motivo: 'El trabajador depositó parte de la deuda',
    });
    await editar(rebajada.id, deudaDe({ montoTotal: '150.00', motivo: MOTIVO }));
    const primera = await planillaConDias(cuenta, { escenario, semana: 0 });
    await calcular(primera);
    await aprobar(primera);
    const autoriza = await crearAutorizador(entorno, cuenta);
    await autorizarDevolucion({ solicita: cuenta.propietario, autoriza }, embargo.id, '30.00');
    const embargoDelReintegro = await pedir(`${RUTA}/${embargo.id}/reintegros`, {
      monto: '30.00',
      motivo: 'El juzgado levantó el embargo antes del corte',
    });
    await pedir(`${RUTA}/${prestamo.id}/reintegros`, { monto: '300.00', motivo: 'Se descontó la cuota de más' });
    const [novedad] = await comoPropietario<{ fecha: string }>(
      'select n.fecha::text as fecha from planilla.novedades n join planilla.abonos_y_reintegros a on a.novedad_id = n.id where a.id = $1',
      [embargoDelReintegro.id],
    );
    const planillaId = await planillaConDias(cuenta, { escenario, semana: semanaDe(novedad!.fecha) });
    await calcular(planillaId);

    await aprobar(planillaId);

    const [recibo] = await recibosDe(cuenta.propietario, planillaId);
    const montos = (naturaleza: string) =>
      recibo!.lineas.filter((linea) => linea.naturaleza === naturaleza).map(({ monto }) => monto);
    expect(montos('reintegro_de_descuento').sort()).toEqual(['30.00', '300.00']);
    expect(montos('condonacion_de_deuda')).toHaveLength(1);
    expect(montos('condonacion_aplicada')).toEqual(montos('condonacion_de_deuda'));
    const reservadas = await comoPropietario<{ debe: string }>(
      `select l.debe from contabilidad.lineas_de_partida l
         join contabilidad.partidas p on p.id = l.partida_id and p.empresa_id = l.empresa_id
        where p.empresa_id = $1 and l.cuenta_id = $2 and l.debe = 30 and l.referencia_reservada is not null`,
      [cuenta.empresaId, cuentas.retenciones],
    );
    expect(reservadas.length).toBeGreaterThan(0);
    // La planilla es la de la semana en que se registraron los reintegros, que puede terminar en el año siguiente.
    const anio = semana(semanaDe(novedad!.fecha)).hasta.slice(0, 4);
    const libro = await lector.get(`/api/planilla/reportes/libro-de-salarios?desde=${anio}-01-01&hasta=${anio}-12-31`);
    const fila = (libro.cuerpo.filas as Array<Record<string, string>>).find((una) => una.reintegro === '330.00')!;
    expect(fila, JSON.stringify(libro.cuerpo.filas)).toBeDefined();
    expect(fila.liquido).toBe(recibo!.neto);
    const centavos = (valor: string) => Math.round(Number(valor) * 100);
    expect(centavos(fila.total!) - centavos(fila.totalDescuentos!) + 33_000).toBe(centavos(recibo!.neto));
  });

  it('todo abono vigente tiene su hecho contable (A6)', async () => {
    const abonos = await comoPropietario<{ id: string }>(
      `select id from planilla.abonos_y_reintegros where empresa_id = $1 and tipo = 'abono' and estado = 'vigente'`,
      [contabilidad.cuenta.empresaId],
    );

    expect(abonos.length).toBeGreaterThan(0);
    for (const { id } of abonos) expect(await contar(PARTIDAS_DE, ['planilla.abonos', id])).toBe(1);
  });
});

describe('la cuota laboral asumida por el patrono', () => {
  it('cuadra entre el resumen del IGSS, la declaración y Contabilidad', async () => {
    const { cuenta, enlazar } = contabilidad;
    const laboralPorPagar = await crearCuentaDeDetalle(cuenta.propietario, { codigo: '1.8', nombre: 'Cuota laboral' });
    await enlazar('cuotas_de_seguridad_social_por_pagar', 'laboral', laboralPorPagar);
    await enlazar('cuota_laboral_asumida_por_el_patrono', null, contabilidad.cuentas.gasto);
    await inscribirEnElIgss(cuenta);
    const afiliado = await afiliadoConSueldoMensual(cuenta, { n: 1, numeroDeAfiliacion: '999' });
    const planillaId = await planillaDeMarzo(cuenta, { escenario: afiliado });
    await comoPropietario(
      `insert into planilla.lineas_de_recibo
         select (jsonb_populate_record(l, jsonb_build_object('id', gen_random_uuid(), 'monto', 48.30,
                   'naturaleza', 'igss_laboral_asumida', 'concepto_id', c.id))).*
           from planilla.lineas_de_recibo l
           join planilla.recibos r on r.id = l.recibo_id
           join planilla.conceptos c on c.empresa_id = l.empresa_id and c.naturaleza = 'igss_laboral_asumida'
          where r.planilla_id = $1 and l.naturaleza = 'igss_patronal'`,
      [planillaId],
    );
    // Como el cálculo, cada línea lleva su reparto: aquí, entera al destino de la persona (PL-11a).
    await comoPropietario(
      `insert into planilla.repartos_de_linea (empresa_id, linea_id, recibo_id, localidad_id, grupo_de_pago_id,
          destino, localidad_de_destino_id, departamento_id, monto)
         select l.empresa_id, l.id, l.recibo_id, l.localidad_id, l.grupo_de_pago_id, c.destino,
                c.localidad_de_destino_id, c.departamento_id, l.monto
           from planilla.lineas_de_recibo l
           join planilla.recibos r on r.id = l.recibo_id
           join planilla.costos_de_recibo c on c.recibo_id = r.id and c.tarjeta_id is null
          where r.planilla_id = $1 and l.naturaleza = 'igss_laboral_asumida'`,
      [planillaId],
    );

    await aprobar(planillaId);

    const reporte = await lector.get('/api/planilla/reportes/resumen-del-igss?desde=2026-03-01&hasta=2026-03-31');
    expect(reporte.cuerpo.totales, JSON.stringify(reporte.cuerpo)).toMatchObject({
      laboralDescontada: '193.20',
      laboralAsumida: '48.30',
      laboral: '241.50',
    });
    const [declaracion] = await comoAplicacion<{ laboral: string }>(cuenta, {
      sql: `select laboral::text from planilla.resumen_para_declarar('2026-03-01')`,
      parametros: [],
    });
    expect(declaracion!.laboral).toBe('241.50');
    expect(await saldoDeLaCuenta(laboralPorPagar)).toBe(-24_150);
  });
});
