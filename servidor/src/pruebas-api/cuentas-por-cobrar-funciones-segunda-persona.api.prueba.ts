import { beforeAll, describe, expect, it } from 'vitest';
import { crearReferencias } from './inventarios.soporte.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import {
  cambio,
  adoptarSuContrasena,
  envejecerElAcceso,
  leerFila,
  MODULOS_DE_VENTAS,
  PERMISO_DE_FUNCIONES,
  reiniciar,
  RUTA_DE_FUNCIONES,
} from './soporte/cuentas-por-cobrar-funciones.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearArticulo, crearBodega } from './soporte/escenario-de-kardex.js';
import { fijarFechaDeInicio } from './soporte/escenario-de-saldos-de-activos.js';
import { cargarSaldoInicial, datosDeSaldoInicial, METODO } from './soporte/escenario-de-saldos-de-inventario.js';
import {
  crearUsuarioConPermisos,
  CONTRASENA_DE_PRUEBA,
  darDeAltaCuenta,
  type CuentaDePrueba,
} from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;

describe('segunda persona y control de existencias', () => {
  let segunda: ClienteApi;
  let usuarioDeLaSegunda: string;
  let contrasenaDeLaSegunda: string;
  let sinVerCajas: ClienteApi;

  beforeAll(async () => {
    cuenta = await darDeAltaCuenta(entorno, {
      nombre: 'Funciones segunda',
      usuario: 'funcionessegunda',
      modulos: MODULOS_DE_VENTAS,
    });
    segunda = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Segunda',
      apellidos: 'Persona',
      permisos: [PERMISO_DE_FUNCIONES, 'usuarios.editar'],
    });
    ({ usuario: usuarioDeLaSegunda, contrasena: contrasenaDeLaSegunda } = await adoptarSuContrasena(segunda));
    sinVerCajas = segunda;
    await envejecerElAcceso(cuenta.cuentaId, cuenta.empresaId);
  });

  it('con otra persona con el permiso, apagar existencias pide su autorización', async () => {
    const sola = await cuenta.propietario.put(RUTA_DE_FUNCIONES, cambio({ controlDeExistencias: false }));

    expect(sola.estado).toBe(422);
    expect(sola.cuerpo.error.codigo).toBe('autorizacion_requerida');
    expect((await leerFila(cuenta.empresaId)).control_de_existencias).toBe(true);
  });

  it('la contraseña equivocada o la de uno mismo no autorizan', async () => {
    const mal = await cuenta.propietario.put(
      RUTA_DE_FUNCIONES,
      cambio({
        controlDeExistencias: false,
        segundaPersona: { usuario: usuarioDeLaSegunda, contrasena: 'incorrecta' },
      }),
    );
    const mismo = await cuenta.propietario.put(
      RUTA_DE_FUNCIONES,
      cambio({
        controlDeExistencias: false,
        segundaPersona: { usuario: cuenta.usuario, contrasena: CONTRASENA_DE_PRUEBA },
      }),
    );

    expect(mal.cuerpo.error.codigo).toBe('autorizacion_invalida');
    expect(mismo.cuerpo.error.codigo).toBe('autorizacion_invalida');
  });

  it('con la autorización de la otra persona se apaga, sin mercadería no pide conteo, y queda su nombre en la autorización', async () => {
    const respuesta = await cuenta.propietario.put(
      RUTA_DE_FUNCIONES,
      cambio({
        controlDeExistencias: false,
        segundaPersona: { usuario: usuarioDeLaSegunda, contrasena: contrasenaDeLaSegunda },
      }),
    );

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect((await leerFila(cuenta.empresaId)).control_de_existencias).toBe(false);
    const autorizaciones = await comoPropietario<{
      autoaprobada: boolean;
      autorizada_por: string;
      solicitada_por: string;
    }>(
      `select autoaprobada, autorizada_por, solicitada_por from cuentas_por_cobrar.autorizaciones_de_caja
       where empresa_id = $1 and autoaprobada = false`,
      [cuenta.empresaId],
    );
    expect(autorizaciones).toHaveLength(1);
    expect(autorizaciones[0]!.autorizada_por).not.toBe(autorizaciones[0]!.solicitada_por);
  });

  it('quien no ve todas las cajas no puede apagar lo que depende de ellas', async () => {
    await reiniciar(cuenta.empresaId);

    const respuesta = await sinVerCajas.put(RUTA_DE_FUNCIONES, cambio({ controlDeExistencias: false }));

    expect(respuesta.cuerpo.error.codigo).toBe('requiere_ver_todas_las_cajas');
  });
});

describe('apagar el control de existencias con mercadería', () => {
  it('pide el conteo valuado a hoy y lo deja como inventario periódico', async () => {
    const conInventarios = await darDeAltaCuenta(entorno, {
      nombre: 'Con mercadería',
      usuario: 'conmercaderia',
      modulos: [...MODULOS_DE_VENTAS, 'libro-de-compras', 'inventarios'],
    });
    const referencias = await crearReferencias(conInventarios.propietario);
    const bodegaId = await crearBodega(conInventarios.propietario);
    const articuloId = await crearArticulo(conInventarios.propietario, referencias);
    expect((await fijarFechaDeInicio(conInventarios, '2026-09-01')).estado).toBe(200);
    expect((await conInventarios.propietario.post(METODO, { metodo: 'promedio_ponderado' })).estado).toBe(200);
    await cargarSaldoInicial(conInventarios.propietario, datosDeSaldoInicial({ articuloId, bodegaId }, '10', '75.00'));

    const sinConteo = await conInventarios.propietario.put(RUTA_DE_FUNCIONES, cambio({ controlDeExistencias: false }));
    const conConteo = await conInventarios.propietario.put(
      RUTA_DE_FUNCIONES,
      cambio({ controlDeExistencias: false, conteo: { valor: '75.00' } }),
    );

    expect(sinConteo.cuerpo.error.codigo).toBe('existencias_sin_conteo');
    expect(conConteo.estado, JSON.stringify(conConteo.cuerpo)).toBe(200);
    const periodicos = await comoPropietario<{
      tipo: string;
      valor: string;
      contado_por: string;
      autorizado_por: string;
    }>(
      'select tipo, valor, contado_por, autorizado_por from cuentas_por_cobrar.inventarios_periodicos where empresa_id = $1',
      [conInventarios.empresaId],
    );
    expect(periodicos).toHaveLength(1);
    expect(periodicos[0]).toMatchObject({ tipo: 'cambio_de_control', valor: '75.00' });
    expect(periodicos[0]!.contado_por).toBe(periodicos[0]!.autorizado_por);
  });
});
