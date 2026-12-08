import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { AccesoDenegado, RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { AuditoriaEnMemoria, operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { FormaInvalida } from '../../../dominio/forma-de-venta.js';
import { TituloNoPermitido } from '../../../dominio/titulo-permitido.js';
import { FormasEnMemoria, ReferenciasDeFormaEnMemoria } from '../../../pruebas/dobles-de-formas.js';
import { NumeracionesEnMemoria } from '../../../pruebas/dobles-de-numeraciones.js';
import type { SolicitudDeFormaNueva } from '../../dto/forma-de-venta.dto.js';
import { CajaNoEncontrada } from '../../errores-de-numeracion.js';
import { FormaConVentas } from '../../errores-de-forma.js';
import { ActualizarForma } from './actualizar-forma.js';
import { CrearForma } from './crear-forma.js';
import { EliminarForma } from './eliminar-forma.js';
import { ListarFormas } from './listar-formas.js';
import { ObtenerForma } from './obtener-forma.js';
import { guardiaDePrueba } from '../../funciones/dobles-de-funciones.soporte.js';

const operador = operadorDePrueba();
const CAJA = randomUUID();
const USUARIO = randomUUID();
const CON_PERMISO = { puedeConfigurarControl: true };
const SIN_PERMISO = { puedeConfigurarControl: false };

const nueva = (cambios: Partial<SolicitudDeFormaNueva> = {}): SolicitudDeFormaNueva => ({
  nombre: 'Mostrador',
  activa: true,
  tituloDelComprobante: 'Comprobante de venta',
  plantilla: 'ticket_80',
  admiteCredito: false,
  aplicaATodasLasCajas: true,
  aplicaATodosLosUsuarios: true,
  cajas: [],
  usuarios: [],
  prefijo: 'cv',
  ...cambios,
});

let auditoria: AuditoriaEnMemoria;
let numeraciones: NumeracionesEnMemoria;
let referencias: ReferenciasDeFormaEnMemoria;

function casosDeUso() {
  numeraciones = new NumeracionesEnMemoria();
  const formas = new FormasEnMemoria(numeraciones);
  referencias = new ReferenciasDeFormaEnMemoria();
  referencias.cajas.add(CAJA);
  referencias.usuarios.add(USUARIO);
  auditoria = new AuditoriaEnMemoria();
  const dependencias = {
    guardia: guardiaDePrueba(),
    repositorio: formas,
    consultas: formas,
    referencias,
    numeraciones,
    consultasDeNumeraciones: numeraciones,
    auditoria,
  };
  return {
    listar: new ListarFormas(dependencias),
    obtener: new ObtenerForma(dependencias),
    crear: new CrearForma(dependencias),
    actualizar: new ActualizarForma(dependencias),
    eliminar: new EliminarForma(dependencias),
  };
}

let casos: ReturnType<typeof casosDeUso>;

beforeEach(() => {
  casos = casosDeUso();
});

describe('crear una forma de control', () => {
  it('nace de control, con su numeración general y todo en la auditoría', async () => {
    const creada = await casos.crear.ejecutar(operador, { solicitud: nueva(), ...CON_PERMISO });

    expect(creada).toMatchObject({ clase: 'control', prefijo: 'CV', activa: true });
    expect(creada.numeraciones).toHaveLength(1);
    expect(auditoria.acciones()).toEqual([
      'cuentas-por-cobrar.numeraciones:configurar',
      'cuentas-por-cobrar.formas:configurar',
    ]);
  });

  it('el título sale de una lista cerrada y la plantilla también', async () => {
    const titulo = nueva({ tituloDelComprobante: 'Factura' as never });
    const plantilla = nueva({ plantilla: 'carta' as never });

    await expect(casos.crear.ejecutar(operador, { solicitud: titulo, ...CON_PERMISO })).rejects.toThrow(FormaInvalida);
    await expect(casos.crear.ejecutar(operador, { solicitud: plantilla, ...CON_PERMISO })).rejects.toThrow(
      FormaInvalida,
    );
  });

  it('una forma de control no se puede llamar factura, serie ni DTE', async () => {
    for (const nombre of ['Factura', 'F4CTURA rápida', 'Serie A', 'DTE']) {
      await expect(casos.crear.ejecutar(operador, { solicitud: nueva({ nombre }), ...CON_PERMISO })).rejects.toThrow(
        TituloNoPermitido,
      );
    }
  });

  it('el prefijo de la numeración pasa por la validación de prefijos', async () => {
    const parecido = casos.crear.ejecutar(operador, { solicitud: nueva({ prefijo: 'FAC' }), ...CON_PERMISO });

    await expect(parecido).rejects.toThrow(TituloNoPermitido);
  });

  it('las cajas y los usuarios elegidos deben existir en la empresa', async () => {
    const cajaAjena = nueva({ aplicaATodasLasCajas: false, cajas: [{ cajaId: randomUUID(), predeterminada: false }] });
    const usuarioAjeno = nueva({ aplicaATodosLosUsuarios: false, usuarios: [randomUUID()] });

    await expect(casos.crear.ejecutar(operador, { solicitud: cajaAjena, ...CON_PERMISO })).rejects.toThrow(
      CajaNoEncontrada,
    );
    await expect(casos.crear.ejecutar(operador, { solicitud: usuarioAjeno, ...CON_PERMISO })).rejects.toThrow(
      FormaInvalida,
    );
  });

  it('sin filas y sin «todas» la forma no es de nadie: se guarda tal cual, sin deducir', async () => {
    const solicitud = nueva({ aplicaATodasLasCajas: false, aplicaATodosLosUsuarios: false });

    const creada = await casos.crear.ejecutar(operador, { solicitud, ...CON_PERMISO });

    expect(creada).toMatchObject({
      aplicaATodasLasCajas: false,
      aplicaATodosLosUsuarios: false,
      cajas: [],
      usuarios: [],
    });
  });

  it('guarda las cajas con su predeterminada y los usuarios', async () => {
    const solicitud = nueva({
      aplicaATodasLasCajas: false,
      aplicaATodosLosUsuarios: false,
      cajas: [{ cajaId: CAJA, predeterminada: true }],
      usuarios: [USUARIO],
    });

    const creada = await casos.crear.ejecutar(operador, { solicitud, ...CON_PERMISO });

    expect(creada.cajas).toEqual([{ cajaId: CAJA, predeterminada: true }]);
    expect(creada.usuarios).toEqual([USUARIO]);
  });
});

describe('empresa inscrita', () => {
  it('sin NIT ni historial fiscal basta formas.crear', async () => {
    await expect(casos.crear.ejecutar(operador, { solicitud: nueva(), ...SIN_PERMISO })).resolves.toBeDefined();
  });

  it('inscrita, crear, cambiar y eliminar exigen configurar-control', async () => {
    const existente = await casos.crear.ejecutar(operador, { solicitud: nueva(), ...CON_PERMISO });
    referencias.inscrita = true;
    const { prefijo, ...cambio } = nueva({ nombre: 'Cambiada' });

    await expect(
      casos.crear.ejecutar(operador, { solicitud: nueva({ nombre: 'Otra', prefijo: 'OT' }), ...SIN_PERMISO }),
    ).rejects.toThrow(AccesoDenegado);
    await expect(
      casos.actualizar.ejecutar(operador, { formaId: existente.id, solicitud: cambio, ...SIN_PERMISO }),
    ).rejects.toThrow(AccesoDenegado);
    await expect(casos.eliminar.ejecutar(operador, { formaId: existente.id, ...SIN_PERMISO })).rejects.toThrow(
      AccesoDenegado,
    );
    await expect(
      casos.actualizar.ejecutar(operador, { formaId: existente.id, solicitud: cambio, ...CON_PERMISO }),
    ).resolves.toMatchObject({ nombre: 'Cambiada' });
    expect(prefijo).toBe('cv');
  });
});

describe('cambiar, inactivar y eliminar', () => {
  it('cada cambio queda con el antes y el después, y inactivar también se audita como tal', async () => {
    const creada = await casos.crear.ejecutar(operador, { solicitud: nueva(), ...CON_PERMISO });
    auditoria.entradas.length = 0;
    const { prefijo, ...cambio } = nueva({ admiteCredito: true, activa: false });

    const cambiada = await casos.actualizar.ejecutar(operador, {
      formaId: creada.id,
      solicitud: cambio,
      ...CON_PERMISO,
    });

    expect(cambiada).toMatchObject({ admiteCredito: true, activa: false });
    expect(auditoria.acciones()).toEqual([
      'cuentas-por-cobrar.formas:configurar',
      'cuentas-por-cobrar.formas:inactivar',
    ]);
    expect(auditoria.entradas[0]!.anterior).toMatchObject({
      antes: { admiteCredito: false },
      despues: { admiteCredito: true },
    });
    expect(prefijo).toBe('cv');
  });

  it('un cambio sin diferencias no se audita', async () => {
    const creada = await casos.crear.ejecutar(operador, { solicitud: nueva(), ...CON_PERMISO });
    auditoria.entradas.length = 0;
    const { prefijo, ...igual } = nueva();

    await casos.actualizar.ejecutar(operador, { formaId: creada.id, solicitud: igual, ...CON_PERMISO });

    expect(auditoria.entradas).toEqual([]);
    expect(prefijo).toBe('cv');
  });

  it('eliminar quita la forma y sus numeraciones sin uso, y todo queda en la auditoría', async () => {
    const creada = await casos.crear.ejecutar(operador, { solicitud: nueva(), ...CON_PERMISO });
    auditoria.entradas.length = 0;

    await casos.eliminar.ejecutar(operador, { formaId: creada.id, ...CON_PERMISO });

    expect(await casos.listar.ejecutar(operador)).toEqual([]);
    expect(numeraciones.registros.size).toBe(0);
    expect(auditoria.acciones()).toEqual([
      'cuentas-por-cobrar.numeraciones:eliminar',
      'cuentas-por-cobrar.formas:eliminar',
    ]);
  });

  it('con documentos en alguna numeración no se elimina: se inactiva', async () => {
    const creada = await casos.crear.ejecutar(operador, { solicitud: nueva(), ...CON_PERMISO });
    numeraciones.conDocumentos.add(creada.numeraciones[0]!.id);

    await expect(casos.eliminar.ejecutar(operador, { formaId: creada.id, ...CON_PERMISO })).rejects.toThrow(
      FormaConVentas,
    );
    expect(await casos.listar.ejecutar(operador)).toHaveLength(1);
  });

  it('avisa si no existe o es de otra empresa', async () => {
    await expect(casos.obtener.ejecutar(operador, randomUUID())).rejects.toThrow(RecursoNoEncontrado);
  });
});
