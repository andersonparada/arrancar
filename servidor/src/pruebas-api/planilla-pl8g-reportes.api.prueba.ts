/** PL-8g: lo que dicen los reportes de descuentos, la reserva de los embargos y el cierre (§37.23, puntos 12 y 13). */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { fijarElInicioDeLaEmpresa } from './soporte/contabilidad-de-modulos.js';
import { autorizarDevolucion, crearAutorizador } from './soporte/devolucion-de-embargo.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { cargarAnticipo } from './planilla-anticipos-cargados.soporte.js';
import {
  CONSTANCIA_DE_PRESTAMO,
  RUTA_DE_DESCUENTOS as RUTA,
  crearDescuento,
  embargoDe,
  planillaConDias,
  prestamoDe,
} from './planilla-descuentos.soporte.js';
import { fijarVariableDePlanilla } from './planilla-pagos.soporte.js';
import { RUTA_DE_PLANILLAS, prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import { hoyEnGuatemala } from './soporte/hoy.js';

const NOTA_DE_RESERVA = 'Este reporte no incluye descuentos reservados; el total puede ser parcial.';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let sinEmbargos: ClienteApi;

const ok = (respuesta: { estado: number; cuerpo: unknown }) =>
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);

const reintegrar = async (id: string, datos: { monto: string; forma?: string }) =>
  ok(
    await cuenta.propietario.post(`${RUTA}/${id}/reintegros`, {
      ...datos,
      motivo: `Se descontó de más: ${datos.monto}`,
    }),
  );

async function aprobarLaSemana(aprobador: ClienteApi) {
  const planilla = await planillaConDias(cuenta, { escenario, semana: 0 });
  ok(await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla}/calcular`, {}));
  ok(
    await aprobador.post(`${RUTA_DE_PLANILLAS}/${planilla}/aprobar`, {
      motivoBajoMinimo: 'Jornal de prueba bajo el mínimo',
    }),
  );
}

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Reportes de descuentos',
    usuario: 'reportesdescuentos',
    modulos: ['terceros', 'planilla', 'bancos', 'contabilidad'],
  });
  escenario = await prepararPlanilla(cuenta, { jornalDelPuesto: '300' });
  for (const [clave, valor] of [
    ['planilla.anticipos.separacion_de_funciones', 'avisar'],
    ['planilla.provisiones.indemnizacion', 'ninguna'],
  ] as const) {
    await fijarVariableDePlanilla(entorno, cuenta.empresaId, { clave, valor });
  }
  await fijarElInicioDeLaEmpresa(cuenta, '2026-01-01');
  ok(
    await cuenta.propietario.put('/api/contabilidad/inicio', {
      fecha: '2026-01-01',
      caso: 'desde_la_carga',
      mascara: '9.9.99.99',
    }),
  );
  const conPermisos = (nombres: string, permisos: string[]) =>
    crearUsuarioConPermisos(entorno, cuenta, {
      nombres,
      apellidos: 'Reportes',
      permisos: [...permisos, 'planilla.grupos-de-pago.ver-todos', 'empresas.localidades.ver-todas'],
    });
  const aprobador = await conPermisos('Aprueba', [
    'planilla.montos.ver',
    'planilla.planillas.aprobar',
    'planilla.planillas.ver',
  ]);
  sinEmbargos = await conPermisos('Sin embargos', ['planilla.montos.ver', 'planilla.reportes.ver']);
  const embargo = await crearDescuento(
    cuenta.propietario,
    embargoDe(escenario, { clase: 'embargo_alimentos', cuota: '50.00' }),
  );
  const prestamo = await crearDescuento(
    cuenta.propietario,
    prestamoDe(escenario, { cuota: '100.00', montoTotal: '1000.00' }),
  );
  await aprobarLaSemana(aprobador);
  const autoriza = await crearAutorizador(entorno, cuenta);
  await autorizarDevolucion({ solicita: cuenta.propietario, autoriza }, embargo.id, '11.00');
  await reintegrar(prestamo.id, { monto: '13.00' });
  await fijarVariableDePlanilla(entorno, cuenta.empresaId, {
    clave: 'planilla.descuentos.forma_de_reintegro',
    valor: 'por_bancos',
  });
  await reintegrar(embargo.id, { monto: '11.00', forma: 'por_banco' });
  await reintegrar(prestamo.id, { monto: '12.00', forma: 'por_banco' });
  await cargarAnticipo(cuenta.propietario, {
    trabajadorId: escenario.trabajadorId,
    forma: 'cuota',
    cuota: '10.00',
    montoTotal: '77.00',
    fechaDeInicio: '2026-03-02',
    valeDeEntregaAnterior: 'Vale 9',
  });
  const deuda = await crearDescuento(cuenta.propietario, {
    ...prestamoDe(escenario, { clase: 'deuda_con_el_patrono', cuota: '20.00', montoTotal: '200.00' }),
    ...CONSTANCIA_DE_PRESTAMO,
  });
  ok(await cuenta.propietario.post(`${RUTA}/${deuda.id}/terminar`, { motivo: 'Se le perdona la deuda' }));
});

async function reporte(clave: string, quien: ClienteApi = cuenta.propietario, consulta = '') {
  const respuesta = await quien.get(`/api/planilla/reportes/${clave}${consulta}`);
  ok(respuesta);
  return respuesta.cuerpo as {
    filas: Record<string, string | null>[];
    totales: Record<string, string> | null;
    notas: string[];
    secciones: { clave: string; filas: Record<string, string | null>[]; totales?: Record<string, string> }[];
  };
}

const montos = (filas: Record<string, string | null>[]) => filas.map(({ monto }) => monto);

describe('la reserva de los embargos en los reportes', () => {
  it('sin verlos no salen sus reintegros ni se suman, y la nota es fija', async () => {
    const completo = await reporte('reintegros-por-pagar');
    const reservado = await reporte('reintegros-por-pagar', sinEmbargos);

    expect(montos(completo.filas).sort()).toEqual(['11.00', '12.00']);
    expect(completo.notas).not.toContain(NOTA_DE_RESERVA);
    expect(montos(reservado.filas)).toEqual(['12.00']);
    expect(reservado.totales).toMatchObject({ monto: '12.00' });
    expect(reservado.notas).toContain(NOTA_DE_RESERVA);
    expect((await reporte('novedades-de-descuentos-sin-tomar', sinEmbargos)).notas).toContain(NOTA_DE_RESERVA);
  });
});

describe('registrado y pagado por la misma persona', () => {
  it('no señala el reintegro en planilla y lista aparte lo entregado sin constancia', async () => {
    const clave = 'registrado-y-pagado-por-la-misma-persona';
    const lectura = await reporte(clave);
    const delAnoAnterior = await reporte(clave, cuenta.propietario, '?desde=2025-06-01&hasta=2026-05-31');

    expect(montos(lectura.filas)).not.toContain('13.00');
    const seccion = delAnoAnterior.secciones.find(({ clave }: { clave: string }) => clave === 'sin-constancia');
    expect(seccion!.filas).toEqual([expect.objectContaining({ vale: 'Vale 9', monto: '77.00' })]);
  });
});

describe('descuentos condonados', () => {
  it('dice de qué es, quién condonó, el estado y suma por estado', async () => {
    const lectura = await reporte('descuentos-condonados');

    expect(lectura.filas).toEqual([
      expect.objectContaining({
        clase: 'Deuda con el patrono',
        subtipo: 'Préstamo',
        tratamiento: 'Ingreso afecto en planilla',
        estado: 'Entrará en la próxima planilla o en el finiquito',
        pendiente: '200.00',
        monto: '200.00',
        autor: expect.any(String),
      }),
    ]);
    expect(lectura.totales).toMatchObject({ aplicado: '0.00', pendiente: '200.00', fuera: '0.00', monto: '200.00' });
  });
});

describe('quien ya se fue', () => {
  beforeAll(async () => {
    ok(
      await cuenta.propietario.post(`/api/planilla/trabajadores/${escenario.trabajadorId}/terminar`, {
        fechaDeFin: '2026-06-30',
        causaDeFin: 'fin_de_plazo_u_obra',
        confirmoSinInamovilidad: true,
        confirmoRenunciaEscritaYVoluntaria: true,
      }),
    );
  });

  it('la contingencia suma sus reintegros y avisa la condonación sin monto', async () => {
    const { filas } = await reporte('contingencia-laboral');
    const reservado = await reporte('contingencia-laboral', sinEmbargos);

    const de = (aviso: string, lista = filas) => montos(lista.filter((fila) => fila.aviso === aviso)).sort();
    expect(de('reintegro_sin_pagar')).toEqual(['11.00', '12.00', '13.00']);
    expect(de('condonacion_sin_tomar')).toEqual([null]);
    expect(de('reintegro_sin_pagar', reservado.filas)).toEqual(['12.00', '13.00']);
  });
});

describe('las novedades sin tomar de quien ya se fue', () => {
  it('una fila por condonación, en su sección, con subtotales y sin total general', async () => {
    const lectura = await reporte('novedades-de-descuentos-sin-tomar');

    const [seLeDebe, condonaciones] = lectura.secciones;
    expect(lectura.filas).toEqual([]);
    expect(lectura.totales).toBeNull();
    expect(montos(seLeDebe!.filas)).toEqual(['13.00']);
    expect(seLeDebe!.totales).toEqual({ monto: '13.00' });
    expect(montos(condonaciones!.filas)).toEqual(['200.00']);
    expect(condonaciones!.totales).toEqual({ monto: '200.00' });
  });
});

describe('la revisión del cierre', () => {
  it('dice cuántos reintegros siguen por pagar, sin montos ni personas', async () => {
    const [anio, mes] = hoyEnGuatemala().split('-');
    const revision = await cuenta.propietario.post(`/api/contabilidad/periodos/${anio}/${Number(mes)}/revision`);
    ok(revision);

    expect(revision.cuerpo.hallazgos).toContainEqual(
      expect.objectContaining({ codigo: 'reintegros_por_pagar', nivel: 'aviso', mensaje: 'Reintegros por pagar: 2' }),
    );
  });
});

describe('los datos que manda el servidor de un descuento', () => {
  it('trae las acciones con su motivo, el beneficiario por nombre y los conceptos elegibles', async () => {
    const lista = await cuenta.propietario.get(`${RUTA}?clase=embargo_alimentos`);
    const conceptos = await cuenta.propietario.get(`${RUTA}/conceptos-elegibles`);
    ok(lista);
    ok(conceptos);

    expect(lista.cuerpo[0].beneficiario).toMatchObject({ nombre: expect.any(String) });
    expect(lista.cuerpo[0].acciones).toContainEqual({ accion: 'anular', bloqueo: expect.stringContaining('planilla') });
    expect(conceptos.cuerpo).toContainEqual(expect.objectContaining({ clase: 'anticipo' }));
  });
});
