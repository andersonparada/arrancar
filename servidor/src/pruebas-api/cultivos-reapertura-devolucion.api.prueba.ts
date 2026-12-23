/**
 * CU-CT-b, ajuste (b) (respuesta del 2026-12-22): al reabrir un ciclo que salió de una división, lo que se le había llevado
 * a variación de producción vuelve a él, y en cadena el ciclo siguiente recibe su parte una sola vez. Mientras CU-CT-c no
 * devuelva lo recalculado con el origen cerrado, esa aplicación no se anula.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { busEventos } from '../modulos/core/eventos/bus-eventos.js';
import { enTransaccionQueSeDeshace } from './soporte/como-aplicacion.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_CICLOS } from './soporte/escenario-de-ciclos.js';
import { RUTA_DE_APLICACIONES, armarDevoluciones, type CicloAplicado } from './soporte/escenario-de-devolucion.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let e: Awaited<ReturnType<typeof armarDevoluciones>>;
const eventos: Array<Record<string, unknown>> = [];

beforeAll(async () => {
  for (const nombre of [
    'cultivos.ajuste_de_division_a_variacion',
    'cultivos.ajuste_de_division_desde_variacion',
    'cultivos.ciclo_reabierto',
  ] as const)
    busEventos.suscribir(nombre, (datos) => {
      eventos.push({ nombre, ...datos });
    });
  e = await armarDevoluciones(entorno, 'devolucionvariacion');
});

/** X (4,000 m²) con Q20.00 y su división Y de 1,000 m², que arranca con Q5.00. */
async function dividido(): Promise<CicloAplicado & { y: string }> {
  const x = await e.cicloAplicado();
  const y = await e.dividir(x.cicloId, { fecha: '2026-07-01', parcelaId: x.parcelaId, cantidad: '1000' });
  return { ...x, y };
}

/** Y dividido a su vez: Z se lleva la mitad de Y (Q2.50). */
async function enCadena() {
  const c = await dividido();
  const z = await e.dividir(c.y, { fecha: '2026-08-01', parcelaId: c.parcelaId, cantidad: '500' });
  return { ...c, z };
}

/** La aplicación pasa de Q20.00 a Q30.00 (o a Q15.00 con una compra barata). */
const recalcular = (articuloId: string, costoTotal = '400.00', fecha = '2026-04-01') =>
  e.comprar(articuloId, { fecha, costoTotal });

const anular = (aplicacionId: string) =>
  e.propietario.post(`${RUTA_DE_APLICACIONES}/${aplicacionId}/anular`, { motivo: 'Se anotó dos veces' });

const centavosDe = (...cicloIds: string[]) => Promise.all(cicloIds.map((id) => e.centavos(id)));

const saldos = () => Promise.all([e.cuentas.enProceso, e.cuentas.variacion].map(saldoDeLaCuenta));

describe('reabrir un ciclo que salió de una división', () => {
  it('lo que estaba en variación vuelve a él; anulada la aplicación, todo queda en cero', async () => {
    const antes = await saldos();
    const { cicloId: x, y, articuloId, aplicacionId } = await dividido();
    const cosechaId = await e.cerrar(y);
    await recalcular(articuloId);
    expect(await e.ajustesDe(y)).toEqual([{ tratamiento: 'a_variacion', monto: '2.50', compensa: false }]);
    eventos.length = 0;

    const reabierto = await e.reabrir(y);

    expect(await centavosDe(x, y)).toEqual([2250, 750]);
    expect(reabierto.avisos).toContainEqual({
      codigo: 'variacion_devuelta_al_ciclo',
      mensaje: expect.stringContaining('Q 2.50') as string,
    });
    expect(eventos.map((evento) => evento.nombre)).toEqual([
      'cultivos.ajuste_de_division_desde_variacion',
      'cultivos.ciclo_reabierto',
    ]);
    expect(eventos[0]).toMatchObject({ cicloId: x, cicloNuevoId: y, montoCentavos: 250 });
    const [auditoria] = await comoPropietario<{ devuelta: unknown }>(
      `select anterior->'variacionDevuelta' as devuelta from core.auditoria
        where recurso = 'cultivos.ciclos' and registro_id = $1 and accion = 'reabrir'`,
      [y],
    );
    expect(auditoria?.devuelta).toMatchObject({ ajustes: [{ montoCentavos: 250, ajusteId: eventos[0]!.ajusteId }] });
    const cosecha = await e.propietario.post(`/api/cultivos/cosechas/${cosechaId}/anular`, { motivo: 'Corregir' });
    expect(cosecha.estado, JSON.stringify(cosecha.cuerpo)).toBe(200);

    expect((await anular(aplicacionId)).estado).toBe(200);

    expect(await centavosDe(x, y)).toEqual([0, 0]);
    const [enProceso, variacion] = await saldos();
    expect(variacion).toBe(antes[1]);
    // El recálculo se contabiliza y la anulación lo incluye: nada queda en espera.
    expect(enProceso).toBe(antes[0]);
    const [espera] = await comoPropietario<{ total: string }>(
      `select count(*)::text as total from contabilidad.hechos where empresa_id = $1
          and nombre = 'cultivos.insumos_recalculados' and estado = 'con_error'`,
      [e.escenario.cuenta.empresaId],
    );
    expect(Number(espera?.total)).toBe(0);
  });

  it('cerrar y reabrir otra vez no lo duplica, y la liquidación incluye lo devuelto', async () => {
    const { y, articuloId } = await dividido();
    await e.cerrar(y);
    await recalcular(articuloId);
    await e.reabrir(y);

    await e.volverACerrar(y);
    const { filas } = await e.costos(y);
    expect(
      filas.reduce((suma: number, fila: { monto: string }) => suma + Math.round(Number(fila.monto) * 100), 0),
    ).toBe(0);
    const reabierto = await e.reabrir(y);

    expect(await e.centavos(y)).toBe(750);
    expect(await e.ajustesDe(y)).toHaveLength(2);
    expect(reabierto.avisos.map((aviso) => aviso.codigo)).not.toContain('variacion_devuelta_al_ciclo');
  });

  it('un recálculo que baja el costo también vuelve, con su signo', async () => {
    const { cicloId: x, y, articuloId, aplicacionId } = await dividido();
    await e.cerrar(y);
    await recalcular(articuloId, '100.00');

    await e.reabrir(y);

    expect(await e.ajustesDe(y)).toEqual([
      { tratamiento: 'a_variacion', monto: '-1.25', compensa: false },
      { tratamiento: 'desde_variacion', monto: '-1.25', compensa: true },
    ]);
    expect(await centavosDe(x, y)).toEqual([1125, 375]);
    expect((await anular(aplicacionId)).estado).toBe(200);
    expect(await centavosDe(x, y)).toEqual([0, 0]);
  });

  it('con varios rubros y redondeo, el ciclo queda como si nunca se hubiera cerrado', async () => {
    const x = await e.cicloAplicado();
    const segunda = await e.aplicar(x.cicloId, await e.crearRubro('Semilla'));
    const y = await e.dividir(x.cicloId, { fecha: '2026-07-01', parcelaId: x.parcelaId, cantidad: '1333' });
    await e.cerrar(y);
    await recalcular(x.articuloId, '301.00');
    await recalcular(segunda.articuloId, '199.00');

    await e.reabrir(y);

    const total = await e.centavos(x.cicloId);
    const nuevo = await e.centavos(y);
    expect(Math.abs(nuevo - Math.round(((total + nuevo) * 1333) / 4000))).toBeLessThanOrEqual(1);
    expect((await anular(x.aplicacionId)).estado).toBe(200);
    expect((await anular(segunda.aplicacionId)).estado).toBe(200);
    expect(await centavosDe(x.cicloId, y)).toEqual([0, 0]);
  });
});

describe('en cadena X → Y → Z', () => {
  it('con Z abierto, que ya recibió su parte, Y la entrega y un costo tardío no se la vuelve a dar a Z', async () => {
    const { cicloId: x, y, z, articuloId, aplicacionId } = await enCadena();
    await e.cerrar(y);
    await recalcular(articuloId);
    eventos.length = 0;

    await e.reabrir(y);

    expect(await centavosDe(y, z)).toEqual([375, 375]);
    expect(eventos.map((evento) => evento.nombre)).toEqual([
      'cultivos.ajuste_de_division_desde_variacion',
      'cultivos.ajuste_de_division_a_variacion',
      'cultivos.ciclo_reabierto',
    ]);
    await recalcular(articuloId, '600.00', '2026-03-15');
    expect(await centavosDe(y, z)).toEqual([500, 500]);
    expect((await anular(aplicacionId)).estado).toBe(200);
    expect(await centavosDe(x, y, z)).toEqual([0, 0, 0]);
  });

  it('con Z cerrado su parte sigue en variación, y vuelve cuando Z se reabre', async () => {
    const antes = await saldos();
    const { cicloId: x, y, z, articuloId } = await enCadena();
    await e.cerrar(z);
    await e.cerrar(y);
    await recalcular(articuloId);

    await e.reabrir(y);

    expect(await centavosDe(y, z)).toEqual([375, 250]);
    expect(await e.ajustesDe(z)).toEqual([{ tratamiento: 'a_variacion', monto: '1.25', compensa: false }]);
    await recalcular(articuloId, '600.00', '2026-03-15');
    expect(await centavosDe(x, y, z)).toEqual([3000, 500, 250]);
    await e.reabrir(z);
    expect(await centavosDe(y, z)).toEqual([500, 500]);
    expect((await saldos())[1]).toBe(antes[1]);
  });

  it('con X cerrado, a Y le vuelve su parte y Z conserva la que ya había recibido', async () => {
    const { cicloId: x, y, z, articuloId } = await enCadena();
    await e.cerrar(x);
    await e.cerrar(y);
    await recalcular(articuloId);

    await e.reabrir(y);

    expect(await centavosDe(y, z)).toEqual([375, 375]);
    expect(await e.ajustesDe(y)).toEqual([{ tratamiento: 'desde_variacion', monto: '2.50', compensa: false }]);
    // Lo que Y le había dejado a Z sale de Y; Z no lo recibe dos veces.
    expect(await e.ajustesDe(z)).toEqual([
      { tratamiento: 'desde_variacion', monto: '1.25', compensa: false },
      { tratamiento: 'a_variacion', monto: '1.25', compensa: true },
    ]);
  });
});

describe('recálculo con el origen cerrado', () => {
  it('reabierto el origen, vuelve a él sin dárselo otra vez al ciclo nuevo, y la aplicación se anula', async () => {
    const antes = await saldos();
    const { cicloId: x, y, articuloId, aplicacionId } = await dividido();
    await e.cerrar(x);
    await recalcular(articuloId);

    const reabierto = await e.reabrir(x);

    expect(await centavosDe(x, y)).toEqual([2250, 750]);
    expect(reabierto.avisos).toContainEqual({
      codigo: 'variacion_devuelta_al_ciclo',
      mensaje: expect.stringContaining('Q 7.50: volvió de variación de producción agrícola lo que llegó') as string,
    });
    expect((await saldos())[1]).toBe(antes[1]);
    expect((await anular(aplicacionId)).estado).toBe(200);
    expect(await centavosDe(x, y)).toEqual([0, 0]);
    expect(await saldos()).toEqual(antes);
  });
});

describe('quién puede devolver', () => {
  it('quien no ve la localidad no reabre, y otra empresa no devuelve nada', async () => {
    const { y, articuloId } = await dividido();
    await e.cerrar(y);
    await recalcular(articuloId);
    const ajeno = await crearUsuarioConPermisos(entorno, e.escenario.cuenta, {
      nombres: 'Capataz',
      apellidos: 'Deotrafinca',
      permisos: ['cultivos.ciclos.ver', 'cultivos.ciclos.reabrir'],
    });
    const [ajuste] = await comoPropietario<{ id: string }>(
      `select a.id from cultivos.ajustes_de_division a join cultivos.divisiones_de_ciclo d on d.id = a.division_id
        where d.ciclo_nuevo_id = $1`,
      [y],
    );

    const reabierto = await ajeno.post(`${RUTA_DE_CICLOS}/${y}/reabrir`, { motivo: 'Probar' });
    const deOtraEmpresa = await enTransaccionQueSeDeshace({}, async (conexion) => {
      await conexion.query(`select set_config('app.empresa_id', gen_random_uuid()::text, true)`);
      const respuesta = await conexion.query('select * from cultivos.devolver_ajuste_de_variacion($1, current_date)', [
        ajuste!.id,
      ]);
      return respuesta.rows;
    });

    expect(reabierto.estado).toBe(404);
    expect(deOtraEmpresa).toEqual([]);
    expect(await e.ajustesDe(y)).toHaveLength(1);
  });
});
