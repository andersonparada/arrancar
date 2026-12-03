import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { grupoConexiones } from '../../../core/base-datos/conexion.js';
/**
 * Prueba de integración contra PostgreSQL de las numeraciones de control con los casos de uso reales: la seguridad por caja
 * que no ve quien configura, la función `numeracion_en_uso`, el número inicial y los privilegios de la tabla.
 */
import { eq } from 'drizzle-orm';
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import { ActualizarNumeracion } from '../../aplicacion/casos-uso/numeraciones/actualizar-numeracion.js';
import { CrearNumeracion } from '../../aplicacion/casos-uso/numeraciones/crear-numeracion.js';
import { EliminarNumeracion } from '../../aplicacion/casos-uso/numeraciones/eliminar-numeracion.js';
import { FijarNumeroInicial } from '../../aplicacion/casos-uso/numeraciones/fijar-numero-inicial.js';
import { ListarNumeraciones } from '../../aplicacion/casos-uso/numeraciones/listar-numeraciones.js';
import { NumeracionUsada } from '../../dominio/numeracion-de-control.js';
import { contextoDe, errorDePostgres, insertarVenta, ventaDeControl, type Escenario } from './escenario.soporte.js';
import {
  auditoriaDe,
  dependenciasDeNumeraciones as dependencias,
  limpiarEscenarioDeFormas,
  operadorDe as operadorDelEscenario,
  prepararEscenarioDeFormas,
  usuarioQueVeTodas as veTodas,
} from './formas-y-numeraciones.soporte.js';
import { numeracionesDeControl } from './numeraciones-de-control.tablas.js';

let e: Escenario;

beforeAll(async () => {
  e = await prepararEscenarioDeFormas('vcjnumeraciones');
});

afterAll(async () => {
  await limpiarEscenarioDeFormas(e);
  await grupoConexiones.end();
});

const operadorDe = (usuarioId: string, recursosAlcanceTotal: string[] = []) =>
  operadorDelEscenario(e, usuarioId, recursosAlcanceTotal);
const usuarioQueVeTodas = () => veTodas(e);

describe('numeraciones con la base real', () => {
  it('«en uso» lo ve también quien no ve la caja de las ventas, y ya no deja cambiar el prefijo', async () => {
    const [venta] = await insertarVenta(e, ventaDeControl(e, { numero: 21, numeroImpreso: 'CV-000021' }));
    expect(venta).toBeDefined();
    const cambio = { nombre: 'Comprobantes', prefijo: 'ZZ', cajaId: null, activa: true };

    const dependenciasDelCaso = dependencias();
    const alcanceTotal = ['cuentas-por-cobrar.cajas'];

    await expect(
      new ActualizarNumeracion(dependenciasDelCaso).ejecutar(operadorDe(e.usuarioB, alcanceTotal), {
        numeracionId: e.numeracionId,
        solicitud: cambio,
      }),
    ).rejects.toThrow(NumeracionUsada);
    await expect(
      new EliminarNumeracion(dependenciasDelCaso).ejecutar(usuarioQueVeTodas(), e.numeracionId),
    ).rejects.toThrow(NumeracionUsada);
    await expect(
      new FijarNumeroInicial(dependenciasDelCaso).ejecutar(usuarioQueVeTodas(), {
        numeracionId: e.numeracionId,
        numero: 500,
      }),
    ).rejects.toThrow(NumeracionUsada);
  });

  it('crear una de la caja 1 pide tenerla asignada: B no la ve y A sí', async () => {
    const solicitud = {
      nombre: 'Caja 1 propia',
      documento: 'venta' as const,
      formaId: e.formaId,
      cajaId: e.cajaId,
      prefijo: 'C1',
    };

    const deB = new CrearNumeracion(dependencias()).ejecutar(operadorDe(e.usuarioB), solicitud);
    await expect(deB).rejects.toMatchObject({ codigo: 'caja_no_encontrada' });

    const deA = await new CrearNumeracion(dependencias()).ejecutar(operadorDe(e.usuarioA), solicitud);
    expect(deA).toMatchObject({ cajaId: e.cajaId, prefijo: 'C1', vistaPrevia: 'C1-000001' });
  });

  it('fijar el número inicial lo escribe en el correlativo, solo hacia arriba, y se audita', async () => {
    const creada = await new CrearNumeracion(dependencias()).ejecutar(usuarioQueVeTodas(), {
      nombre: 'Para el talonario',
      documento: 'venta',
      formaId: e.formaId,
      cajaId: e.cajaDirectaId,
      prefijo: 'TL',
    });

    const fijada = await new FijarNumeroInicial(dependencias()).ejecutar(usuarioQueVeTodas(), {
      numeracionId: creada.id,
      numero: 350,
    });
    const bajar = new FijarNumeroInicial(dependencias()).ejecutar(usuarioQueVeTodas(), {
      numeracionId: creada.id,
      numero: 349,
    });

    expect(fijada).toMatchObject({ proximoNumero: 350, vistaPrevia: 'TL-000350' });
    await expect(bajar).rejects.toMatchObject({ codigo: 'numero_inicial_no_permitido' });
    expect((await auditoriaDe('cuentas-por-cobrar.numeraciones', creada.id)).map((a) => a.accion)).toEqual([
      'configurar',
      'ajustar',
    ]);
  });

  it('las semillas de los recibos están desde que existe la empresa y el listado enseña su próximo número', async () => {
    const lista = await new ListarNumeraciones(dependencias()).ejecutar(usuarioQueVeTodas());

    const recibos = lista.filter((n) => n.documento !== 'venta');
    expect(recibos.map((n) => n.prefijo).sort()).toEqual(['RC', 'RP']);
    expect(recibos.every((n) => n.vistaPrevia?.endsWith('-000001'))).toBe(true);
  });

  it('la base solo deja cambiar nombre, prefijo, caja y si está activa', async () => {
    const cambiarDocumento = errorDePostgres(
      enTransaccionSegura(contextoDe(e, e.usuarioA), (tx) =>
        tx
          .update(numeracionesDeControl)
          .set({ documento: 'recibo_de_pago' })
          .where(eq(numeracionesDeControl.id, e.numeracionId)),
      ),
    );

    expect((await cambiarDocumento)?.code).toBe('42501');
  });
});
