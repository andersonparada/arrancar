/**
 * CT-ORI-m contra PostgreSQL: el rol y la llave de cada línea y sus protecciones, el recálculo que corrige la cuenta que
 * cargó la salida (H11) y el aviso del cierre por la cuenta que quedó sin enlace con saldo (H6).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { crearCuentaDeDetalle, saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { deMes } from './soporte/escenario-de-cierre-mensual.js';
import { diasDelEjercicio, haceDias, HOY } from './soporte/escenario-de-documentos.js';
import {
  enlazar,
  prepararHechosDeInventarios,
  type EscenarioDeHechosDeInventarios,
} from './soporte/escenario-de-hechos-de-inventarios.js';
import { salida } from './soporte/escenario-de-kardex.js';
import { comprar, costoAdicional } from './soporte/escenario-de-notas.js';

const entorno = usarEntornoApi();
let h: EscenarioDeHechosDeInventarios;
let entradaId = '';

const ok = (respuesta: { estado: number; cuerpo: unknown }, estado = 200) =>
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(estado);

beforeAll(async () => {
  h = await prepararHechosDeInventarios(entorno, 'porlapartidaoriginal');
  entradaId = (await comprar(h.e, h.e.articuloId, { cantidad: '10', costo: 100, dias: diasDelEjercicio(20) }))
    .entradaId as string;
  const renglones = [{ articuloId: h.e.articuloId, cantidad: '10' }];
  ok(
    await salida(h.propietario, h.e, { bodegaId: h.e.bodegaId, fecha: haceDias(diasDelEjercicio(10)), renglones }),
    201,
  );
});

const lineasDe = (condicion: string) =>
  comoPropietario<{ id: string; rol: string | null; llave: string | null }>(
    `select l.id, l.rol, l.llave from contabilidad.lineas_de_partida l
      where l.empresa_id = $1 and ${condicion}`,
    [h.e.cuenta.empresaId],
  );

describe('el rol y la llave de cada línea', () => {
  it('las automáticas los guardan', async () => {
    const lineas = await lineasDe('true');

    expect(lineas.length).toBeGreaterThan(0);
    expect(lineas.filter(({ rol }) => rol === null)).toEqual([]);
  });

  it('una línea de una partida contabilizada no cambia de rol', async () => {
    const [linea] = await lineasDe(`l.rol = 'gasto_por_concepto'`);

    await expect(
      comoPropietario("update contabilidad.lineas_de_partida set rol = 'proveedores' where id = $1", [linea!.id]),
    ).rejects.toThrow();
  });

  it('la base no admite llave sin rol ni textos vacíos', async () => {
    const borrador = await h.propietario.post('/api/contabilidad/partidas', {
      ...{ tipo: 'diario', fecha: HOY, glosa: 'Borrador' },
      lineas: [
        { cuentaId: h.cuentas.iva, debe: '1.00', haber: '0' },
        { cuentaId: h.cuentas.proveedores, debe: '0', haber: '1.00' },
      ],
    });
    ok(borrador, 201);
    const cambiar = (cambio: string) =>
      comoPropietario(`update contabilidad.lineas_de_partida set ${cambio} where partida_id = $1`, [
        borrador.cuerpo.id,
      ]);

    await expect(cambiar("llave = 'x'")).rejects.toThrow('lineas_de_partida_llave_con_rol');
    await expect(cambiar("rol = ''")).rejects.toThrow('lineas_de_partida_rol_y_llave_llenos');
  });
});

describe('con el enlace cambiado después de contabilizar', () => {
  it('H11: el flete sobre lo ya salido va a la cuenta que cargó la salida', async () => {
    const nueva = await crearCuentaDeDetalle(h.propietario, {
      codigo: '6.7',
      nombre: 'Gastos nuevos',
      resultados: true,
    });
    ok(await enlazar(h.propietario, 'gasto_por_concepto', { cuentaId: nueva }));

    const cambios = await h.cambios(['gasto'], async () => {
      ok(await costoAdicional(h.e, { entradaIds: [entradaId], monto: '50.00', dias: diasDelEjercicio(3) }), 201);
    });

    expect(cambios).toEqual([5_000]);
    expect(await saldoDeLaCuenta(nueva)).toBe(0);
    expect(await h.hechosConError()).toEqual([]);
  });

  it('H6: el cierre avisa de la cuenta de balance que se quedó sin enlace y con saldo', async () => {
    await comprar(h.e, h.e.articuloId, { cantidad: '10', costo: 100, dias: 2 });
    const creada = await h.propietario.post('/api/contabilidad/cuentas', {
      ...{ codigo: '1.8', nombre: 'Inventario nuevo', rubro: 'inventarios', esDeDetalle: true },
      ...{ claseDeFlujo: 'operacion', naturaleza: 'deudora', tipo: 'balance' },
    });
    ok(creada, 201);
    ok(await enlazar(h.propietario, 'inventario', { cuentaId: creada.cuerpo.id }));

    const mes = deMes(Number(HOY.slice(5, 7)), Number(HOY.slice(0, 4)));
    const { cuerpo } = await h.propietario.post(`${mes}/revision`);

    expect(cuerpo.hallazgos).toContainEqual(expect.objectContaining({ codigo: 'cuenta_sin_enlace_con_saldo' }));
  });
});
