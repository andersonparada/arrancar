import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { grupoConexiones } from '../../../core/base-datos/conexion.js';
/**
 * Prueba de integración contra PostgreSQL de las formas de control con los casos de uso reales: su numeración general, el
 * permiso de control en una empresa inscrita, los únicos y las ventas que impiden eliminarlas.
 */
import { interpretarErrorDePostgres } from '../../../core/compartido/infraestructura/errores-de-postgres.js';
import { ActualizarForma } from '../../aplicacion/casos-uso/formas/actualizar-forma.js';
import { CrearForma } from '../../aplicacion/casos-uso/formas/crear-forma.js';
import { EliminarForma } from '../../aplicacion/casos-uso/formas/eliminar-forma.js';
import { FormaConVentas } from '../../aplicacion/errores-de-forma.js';
import { comoPropietario, insertarVenta, ventaDeControl, type Escenario } from './escenario.soporte.js';
import {
  auditoriaDe,
  dependenciasDeFormas,
  limpiarEscenarioDeFormas,
  nuevaForma,
  prepararEscenarioDeFormas,
  usuarioQueVeTodas as veTodas,
} from './formas-y-numeraciones.soporte.js';

let e: Escenario;

beforeAll(async () => {
  e = await prepararEscenarioDeFormas('vcjformas');
});

afterAll(async () => {
  await limpiarEscenarioDeFormas(e);
  await grupoConexiones.end();
});

const usuarioQueVeTodas = () => veTodas(e);

describe('formas de control con la base real', () => {
  it('crear guarda la forma, su numeración general, sus cajas y usuarios, y audita las dos', async () => {
    const solicitud = nuevaForma({
      aplicaATodasLasCajas: false,
      aplicaATodosLosUsuarios: false,
      cajas: [{ cajaId: e.cajaId, predeterminada: true }],
      usuarios: [e.usuarioB],
    });

    const creada = await new CrearForma(dependenciasDeFormas()).ejecutar(usuarioQueVeTodas(), {
      solicitud,
      puedeConfigurarControl: false,
    });

    expect(creada).toMatchObject({
      clase: 'control',
      prefijo: solicitud.prefijo,
      cajas: solicitud.cajas,
      usuarios: [e.usuarioB],
    });
    expect(creada.numeraciones).toHaveLength(1);
    expect((await auditoriaDe('cuentas-por-cobrar.formas', creada.id)).map((a) => a.accion)).toEqual(['configurar']);
    expect((await auditoriaDe('cuentas-por-cobrar.numeraciones', creada.numeraciones[0]!.id)).length).toBe(1);
  });

  it('con el NIT puesto, crear exige el permiso de configurar formas de control', async () => {
    await comoPropietario(`update core.empresas set nit = '12345679' where id = $1`, [e.empresaId]);
    try {
      const crear = (puedeConfigurarControl: boolean) =>
        new CrearForma(dependenciasDeFormas()).ejecutar(usuarioQueVeTodas(), {
          solicitud: nuevaForma(),
          puedeConfigurarControl,
        });

      await expect(crear(false)).rejects.toThrow('En una empresa inscrita');
      await expect(crear(true)).resolves.toBeDefined();
    } finally {
      await comoPropietario(`update core.empresas set nit = null where id = $1`, [e.empresaId]);
    }
  });

  it('el mismo prefijo en otra forma se rechaza con su propio error y no deja nada a medias', async () => {
    const primera = nuevaForma();
    await new CrearForma(dependenciasDeFormas()).ejecutar(usuarioQueVeTodas(), {
      solicitud: primera,
      puedeConfigurarControl: true,
    });

    const repetida = new CrearForma(dependenciasDeFormas()).ejecutar(usuarioQueVeTodas(), {
      solicitud: nuevaForma({ prefijo: primera.prefijo }),
      puedeConfigurarControl: true,
    });

    await expect(repetida).rejects.toMatchObject({ codigo: 'prefijo_repetido' });
  });

  it('el nombre repetido, sin importar mayúsculas, sale como duplicado en el campo nombre', async () => {
    const solicitud = nuevaForma();
    await new CrearForma(dependenciasDeFormas()).ejecutar(usuarioQueVeTodas(), {
      solicitud,
      puedeConfigurarControl: true,
    });

    const mismoNombre = new CrearForma(dependenciasDeFormas()).ejecutar(usuarioQueVeTodas(), {
      solicitud: nuevaForma({ nombre: solicitud.nombre.toUpperCase() }),
      puedeConfigurarControl: true,
    });

    const traducido = await mismoNombre.catch(interpretarErrorDePostgres);
    expect(traducido).toMatchObject({
      codigo: 'duplicado',
      message: 'Ya existe una forma de venta con ese nombre.',
      detalles: { campo: 'nombre' },
    });
  });

  it('una forma con ventas no se elimina: se inactiva', async () => {
    const creada = await new CrearForma(dependenciasDeFormas()).ejecutar(usuarioQueVeTodas(), {
      solicitud: nuevaForma(),
      puedeConfigurarControl: true,
    });
    await insertarVenta(
      e,
      ventaDeControl(e, { formaId: creada.id, numeracionId: creada.numeraciones[0]!.id, numeroImpreso: 'XX-000001' }),
    );

    const eliminar = new EliminarForma(dependenciasDeFormas()).ejecutar(usuarioQueVeTodas(), {
      formaId: creada.id,
      puedeConfigurarControl: true,
    });
    const { prefijo, ...cambio } = nuevaForma({ nombre: creada.nombre, activa: false });
    const inactivar = new ActualizarForma(dependenciasDeFormas()).ejecutar(usuarioQueVeTodas(), {
      formaId: creada.id,
      solicitud: cambio,
      puedeConfigurarControl: true,
    });

    await expect(eliminar).rejects.toThrow(FormaConVentas);
    await expect(inactivar).resolves.toMatchObject({ activa: false });
    expect(prefijo).toBeDefined();
  });

  it('una forma sin ventas se elimina con sus numeraciones y queda en la auditoría', async () => {
    const creada = await new CrearForma(dependenciasDeFormas()).ejecutar(usuarioQueVeTodas(), {
      solicitud: nuevaForma(),
      puedeConfigurarControl: true,
    });

    await new EliminarForma(dependenciasDeFormas()).ejecutar(usuarioQueVeTodas(), {
      formaId: creada.id,
      puedeConfigurarControl: true,
    });

    const quedan = await comoPropietario(
      `select 1 from cuentas_por_cobrar.numeraciones_de_control where forma_id = $1`,
      [creada.id],
    );
    expect(quedan).toEqual([]);
    expect((await auditoriaDe('cuentas-por-cobrar.formas', creada.id)).map((a) => a.accion)).toContain('eliminar');
  });
});
