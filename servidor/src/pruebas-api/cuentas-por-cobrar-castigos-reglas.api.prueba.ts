/**
 * CXC-8, reglas con PostgreSQL: desde qué día cabe un castigo o una recuperación, la fecha mínima con su motivo, el
 * veto a anular la factura y que recuperar no toca el Libro de ventas.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { fijarElInicio, cargarSaldo, solicitudDeSaldo } from './soporte/escenario-de-saldos-de-clientes.js';
import { registrarCliente } from './soporte/escenario-de-ventas.js';
import { porCobrar, RUTA, usarEscenarioSinAuxiliar } from './soporte/escenario-sin-auxiliar.js';
import { darDeAltaCuenta } from './soporte/escenarios.js';

const s = usarEscenarioSinAuxiliar('castigoreglas');
const CASTIGOS = `${RUTA}/castigos`;
let consecutivo = 0;

beforeAll(s.preparar);

const haceDias = (dias: number): string =>
  new Date(Date.parse(`${HOY}T00:00:00Z`) - dias * 86_400_000).toISOString().slice(0, 10);
const legible = (fecha: string): string => fecha.split('-').reverse().join('/');

const ok = <T extends { estado: number; cuerpo: any }>(respuesta: T, estado = 200) => {
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(estado);
  return respuesta.cuerpo;
};

/** Una factura de Q1,120.00 de hace diez días, en la cartera. */
async function factura() {
  consecutivo += 1;
  const libro = ok(await s.registrar(`CR${consecutivo}`, { fechaEmision: haceDias(10) }), 201).documento.id as string;
  const [cargo] = await s.enCartera(libro);
  return { libro, cargoId: cargo.id as string };
}

const solicitud = (cargoId: string, monto: string, fecha?: string) => ({
  ...{ cargoId, monto, fecha, causa: 'gestion_agotada' },
  ...{ motivo: 'No contesta', respaldo: 'Tres cartas' },
});
const castigar = (cargoId: string, monto: string, fecha?: string) =>
  s.propietario().post(CASTIGOS, solicitud(cargoId, monto, fecha));
const recuperar = (castigoId: string, monto: string, fecha?: string) =>
  s.propietario().post(`${CASTIGOS}/${castigoId}/recuperaciones`, { monto, fecha, motivo: 'Pagó' });
const anularCastigo = (id: string) => s.propietario().post(`${CASTIGOS}/${id}/anular`, { motivo: 'Error' });
const anularRecuperacion = (id: string) =>
  s.propietario().post(`${RUTA}/recuperaciones/${id}/anular`, { motivo: 'Error' });
const proponer = async (cargoId: string, monto: string) =>
  ok(await s.propietario().get(`${CASTIGOS}/propuesta?cargoId=${cargoId}&monto=${monto}`));

/** El rechazo de una fecha anterior al día en que el monto volvió a caber (hoy). */
const reabierto = `El saldo de este documento se reabrió el ${legible(HOY)}. Use esa fecha o una posterior.`;

describe('castigar después de reabrir el saldo', () => {
  it('tras anular un castigo por todo, otro con fecha anterior se rechaza y el mismo día se acepta', async () => {
    const { cargoId } = await factura();
    ok(await anularCastigo(ok(await castigar(cargoId, '1120.00', haceDias(5)), 201).id));

    const rechazado = await castigar(cargoId, '1120.00', haceDias(3));

    expect(rechazado.cuerpo.error).toMatchObject({ codigo: 'fecha_de_aplicacion_invalida', mensaje: reabierto });
    expect(await proponer(cargoId, '1120.00')).toMatchObject({ fechaMinima: HOY, motivoDeFechaMinima: reabierto });
    ok(await castigar(cargoId, '1120.00', HOY), 201);
  });

  it('si es parcial y cabe en todos los cortes, se acepta con la fecha anterior', async () => {
    const { cargoId } = await factura();
    ok(await anularCastigo(ok(await castigar(cargoId, '300.00', haceDias(5)), 201).id));

    expect((await castigar(cargoId, '1000.00', haceDias(3))).estado).toBe(400);
    expect((await proponer(cargoId, '820.00')).fechaMinima).toBe(haceDias(10));
    ok(await castigar(cargoId, '820.00', haceDias(3)), 201);
  });

  it('tras una recuperación', async () => {
    const { cargoId } = await factura();
    const { id } = ok(await castigar(cargoId, '1120.00', haceDias(5)), 201);
    ok(await recuperar(id, '300.00'), 201);

    expect((await castigar(cargoId, '300.00', haceDias(3))).cuerpo.error.mensaje).toBe(reabierto);
    ok(await castigar(cargoId, '300.00', HOY), 201);
  });
});

describe('fecha de la recuperación', () => {
  it('no antes del castigo, ni futura, ni mientras otra anulada ocupaba lo castigado', async () => {
    const { cargoId } = await factura();
    const { id } = ok(await castigar(cargoId, '1000.00', haceDias(5)), 201);
    expect((await recuperar(id, '1.00', haceDias(6))).cuerpo.error.codigo).toBe('fecha_de_aplicacion_invalida');
    expect((await recuperar(id, '1.00', haceDias(-1))).cuerpo.error.codigo).toBe('fecha_de_aplicacion_invalida');
    const primera = ok(await recuperar(id, '1000.00', haceDias(4)), 201).recuperaciones[0].id as string;
    ok(await anularRecuperacion(primera));

    const rechazada = await recuperar(id, '1000.00', haceDias(3));

    expect(rechazada.cuerpo.error.mensaje).toBe(
      `Ese monto ya estaba recuperado a esa fecha. Use el ${legible(HOY)} o una posterior.`,
    );
    ok(await recuperar(id, '1000.00', HOY), 201);
  });
});

describe('Libro de ventas', () => {
  it('recuperar reabre el saldo por ese monto y no toca el libro', async () => {
    const { libro, cargoId } = await factura();
    const { id } = ok(await castigar(cargoId, '1000.00'), 201);
    const documento = async () => ok(await s.propietario().get(`/api/libro-de-ventas/documentos/${libro}`));
    const antes = await documento();

    ok(await recuperar(id, '300.00'), 201);

    expect((await s.enCartera(libro))[0].saldo).toBe('420.00');
    expect(await documento()).toEqual(antes);
  });

  it('un castigo registrado impide anular la factura; anulado el castigo, sí se puede', async () => {
    const { libro, cargoId } = await factura();
    const { id } = ok(await castigar(cargoId, '100.00'), 201);

    expect((await s.anular(libro)).cuerpo.error.codigo).toBe('cargo_con_movimientos');

    ok(await anularCastigo(id));
    ok(await s.anular(libro));
  });
});

describe('la propuesta y el registro dan la misma fecha mínima y el mismo motivo', () => {
  it('en una factura ingresada desde la bandeja, el día de entrada', async () => {
    const libro = await s.facturar('CRB', [porCobrar('1120.00')], { fechaEmision: haceDias(10) });
    ok(await s.ingresar(libro));
    const [cargo] = await s.enCartera(libro);
    const motivo = `No antes del ${legible(HOY)}: la factura entró a la cartera el ${legible(HOY)}.`;

    expect(await proponer(cargo.id, '10.00')).toMatchObject({ fechaMinima: HOY, motivoDeFechaMinima: motivo });
    expect((await castigar(cargo.id, '10.00', haceDias(1))).cuerpo.error.mensaje).toBe(motivo);
    ok(await castigar(cargo.id, '10.00', HOY), 201);
  });

  it('en un saldo inicial, la fecha de inicio', async () => {
    const cuenta = await darDeAltaCuenta(s.entorno, {
      nombre: 'castigoinicial',
      usuario: 'castigoinicial',
      modulos: ['terceros', 'cuentas-por-cobrar'],
    });
    const { clienteId } = await registrarCliente(cuenta, 'Comercial Ochoa');
    await fijarElInicio(cuenta, haceDias(3));
    const cargoId = await cargarSaldo(cuenta.propietario, solicitudDeSaldo(clienteId, { fechaEmision: haceDias(40) }));
    const motivo = `Es un saldo inicial: no antes de la fecha de inicio, ${legible(haceDias(3))}.`;

    const propuesta = ok(await cuenta.propietario.get(`${CASTIGOS}/propuesta?cargoId=${cargoId}`));
    const rechazado = await cuenta.propietario.post(CASTIGOS, solicitud(cargoId, '1.00', haceDias(4)));

    expect(propuesta).toMatchObject({ fechaMinima: haceDias(3), motivoDeFechaMinima: motivo });
    expect(rechazado.cuerpo.error).toMatchObject({ codigo: 'fecha_anterior_al_inicio', mensaje: motivo });
    ok(await cuenta.propietario.post(CASTIGOS, solicitud(cargoId, '1.00', haceDias(3))), 201);
    const [cuantos] = await comoPropietario<{ total: number }>(
      'select count(*)::int as total from cuentas_por_cobrar.castigos where cargo_id = $1',
      [cargoId],
    );
    expect(cuantos!.total).toBe(1);
  });
});
