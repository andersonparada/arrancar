/**
 * El aviso del cierre por devolver o rebajar con una nota de crédito de un año anterior (§CT-INV-b.10): desde que se
 * contabiliza el hecho hasta el hallazgo del mes, con la base real, y a qué cuenta va (CT-INV-d).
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
import { crearArticulo } from './soporte/escenario-de-kardex.js';
import { devolver, rebajar } from './soporte/escenario-de-notas.js';
import {
  lineaDeInventario,
  recibir,
  registrarDocumento,
  renglonDeRecepcion,
} from './soporte/escenario-de-recepciones.js';

const entorno = usarEntornoApi();
let h: EscenarioDeHechosDeInventarios;
let ajustes: string;

/** Lo que cambian ajustes y el gasto al hacer `trabajo`, en centavos. */
async function cambiosDe(trabajo: () => Promise<unknown>) {
  const antes = await saldoDeLaCuenta(ajustes);
  const [gasto] = await h.cambios(['gasto'], trabajo);
  return { ajustes: (await saldoDeLaCuenta(ajustes)) - antes, gasto };
}

beforeAll(async () => {
  h = await prepararHechosDeInventarios(entorno, 'notasantiguas', { inicioDeLaEmpresa: '2025-01-01' });
  const datos = { codigo: '8', nombre: 'Ajustes de ejercicios anteriores', rubro: 'resultados_acumulados' as const };
  ajustes = await crearCuentaDeDetalle(h.propietario, datos);
  const enlace = await enlazar(h.propietario, 'ajustes_de_ejercicios_anteriores', { cuentaId: ajustes });
  expect(enlace.estado, JSON.stringify(enlace.cuerpo)).toBe(200);
});

const ok = (respuesta: { estado: number; cuerpo: unknown }) =>
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);

/** Una compra recibida y su nota de crédito (sin marca de inventario), las dos con fecha `fecha`. */
async function compraConNota(fecha: string) {
  const articuloId = await crearArticulo(h.propietario, h.e.referencias);
  const fechas = { fechaEmision: fecha, fechaRecepcion: fecha };
  const factura = await registrarDocumento(h.e, { ...fechas, lineas: [lineaDeInventario(h.e, '1120.00')] });
  const renglones = { cantidad: '10', monto: '1000.00', articuloId };
  const recibida = await recibir(h.e, [renglonDeRecepcion(h.e, factura.lineaIds[0]!, renglones)], { fecha });
  ok(recibida);
  const nota = await registrarDocumento(h.e, {
    ...fechas,
    ...{ tipo: 'nota_de_credito', serie: 'N', documentoAfectadoId: factura.documentoId },
    lineas: [lineaDeInventario(h.e, '224.00', { esInventario: false })],
  });
  const entradaId = recibida.cuerpo.documentos[0].renglones[0].movimientoId as string;
  return { lineaId: nota.lineaIds[0]!, entradaId };
}

async function hallazgos() {
  const dia = haceDias(diasDelEjercicio(3));
  const mes = deMes(Number(dia.slice(5, 7)), Number(dia.slice(0, 4)));
  const { cuerpo } = await h.propietario.post(`${mes}/revision`);
  return (cuerpo.hallazgos as { codigo: string; mensaje: string; nivel: string }[]).filter(
    ({ codigo }) => codigo === 'notas_de_ejercicio_anterior',
  );
}

const avisosGuardados = async () => {
  const filas = await comoPropietario<{ nombre: string }>(
    `select nombre from contabilidad.hechos
      where empresa_id = $1 and aviso_codigo = 'nota_de_ejercicio_anterior' order by nombre`,
    [h.e.cuenta.empresaId],
  );
  return filas.map(({ nombre }) => nombre);
};

describe('la nota de crédito y lo que la sigue en bodega', () => {
  it('del mismo año no avisa en el cierre', async () => {
    const { lineaId, entradaId } = await compraConNota(haceDias(diasDelEjercicio(5)));

    const cambios = await cambiosDe(async () =>
      ok(await devolver(h.e, { lineaId, entradaId, cantidad: '2', dias: diasDelEjercicio(3) })),
    );

    expect(cambios).toMatchObject({ ajustes: 0 });
    expect(cambios.gasto).toBeGreaterThan(0);
    expect(await avisosGuardados()).toEqual([]);
    expect(await hallazgos()).toEqual([]);
  });

  it('de un año anterior avisa al devolver y al rebajar', async () => {
    const fecha = `${Number(HOY.slice(0, 4)) - 1}-12-10`;
    const devuelta = await compraConNota(fecha);
    const rebajada = await compraConNota(fecha);

    const alDevolver = await cambiosDe(async () =>
      ok(await devolver(h.e, { ...devuelta, cantidad: '2', dias: diasDelEjercicio(3) })),
    );
    const alRebajar = await cambiosDe(async () =>
      ok(await rebajar(h.e, { lineaId: rebajada.lineaId, monto: '200.00', dias: diasDelEjercicio(3) })),
    );

    // Q200.00 de cada nota, en centavos, y nada al gasto de este año.
    expect(alDevolver).toMatchObject({ ajustes: 20_000, gasto: 0 });
    expect(alRebajar).toMatchObject({ ajustes: 20_000, gasto: 0 });

    expect(await avisosGuardados()).toHaveLength(2);
    expect(await h.hechosConError()).toEqual([]);
    const [hallazgo] = await hallazgos();
    expect(hallazgo).toMatchObject({ nivel: 'aviso', mensaje: expect.stringMatching(/^2 /) });
    expect(hallazgo!.mensaje).toContain('quedó en Ajustes de ejercicios anteriores');
  });
});
