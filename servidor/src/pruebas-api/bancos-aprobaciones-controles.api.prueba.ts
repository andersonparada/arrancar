/**
 * AB-8: los controles de Bancos se cambian con motivo, solo por empresa, su rastro guarda el valor que regía y quien
 * aprueba ve el último cambio de las aprobaciones.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
const RUTA_DE_CAMBIOS = '/api/bancos/solicitudes/cambios-de-controles';
const CONTROLES: [string, unknown][] = [
  ['bancos.aprobaciones.cheques', true],
  ['bancos.aprobaciones.notas_de_debito', true],
  ['bancos.aprobaciones.transferencias', true],
  ['bancos.aprobaciones.niveles', [{ desde: '500.00', aprobadores: 1 }]],
  ['bancos.aprobaciones.acumular_por', 'semana'],
  ['bancos.cuentas.permitir_sobregiro', true],
  ['bancos.conciliaciones.exigir_estado_de_cuenta', false],
  ['bancos.anulaciones.misma_fecha', true],
];

let cuenta: CuentaDePrueba;
let aprobador: ClienteApi;
let sinAprobar: ClienteApi;

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Controles', usuario: 'propcontroles', modulos: ['bancos'] });
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprueba',
    apellidos: 'Controles',
    permisos: ['bancos.solicitudes.ver', 'bancos.solicitudes.aprobar'],
  });
  sinAprobar = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Solo',
    apellidos: 'Mira',
    permisos: ['bancos.solicitudes.ver'],
  });
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: cuenta.empresaId });
});

const poner = (clave: string, cuerpo: Record<string, unknown>) =>
  entorno.soporte.put(`/api/configuracion/${clave}`, { nivel: 'empresa', ...cuerpo });

const rastroDe = (clave: string) =>
  comoPropietario(
    `select anterior, motivo from core.auditoria
      where recurso = 'bancos.configuracion' and registro_id = $1 and empresa_id = $2 order by creado_en, id`,
    [clave, cuenta.empresaId],
  );

describe('cambiar un control de Bancos', () => {
  it.each(CONTROLES)('%s pide motivo y no admite el nivel de cuenta', async (clave, valor) => {
    const sinMotivo = await poner(clave, { valor });
    const deCuenta = await poner(clave, { valor, nivel: 'cuenta', motivo: 'Todas a la vez' });

    expect(sinMotivo.cuerpo.error.codigo).toBe('motivo_de_configuracion_requerido');
    expect(deCuenta.cuerpo.error.codigo).toBe('nivel_no_permitido');
    expect(await rastroDe(clave)).toEqual([]);
  });

  it('el rastro guarda el valor de omisión que regía, y al restablecer el que queda', async () => {
    const clave = 'bancos.conciliaciones.exigir_estado_de_cuenta';
    expect((await poner(clave, { valor: false, motivo: 'Sin estados en PDF' })).estado).toBe(204);
    const sinMotivo = await entorno.soporte.delete(`/api/configuracion/${clave}?nivel=empresa`);
    const quitado = await entorno.soporte.delete(`/api/configuracion/${clave}?nivel=empresa&motivo=Ya%20hay`);

    expect(sinMotivo.estado).toBe(400);
    expect(quitado.estado).toBe(204);
    expect(await rastroDe(clave)).toMatchObject([
      { motivo: 'Sin estados en PDF', anterior: { valorAnterior: true, guardadoEnElNivel: null, valorNuevo: false } },
      { motivo: 'Ya hay', anterior: { valorAnterior: false, guardadoEnElNivel: false, valorQueQueda: true } },
    ]);
  });

  it('su rastro es permanente', async () => {
    const filas = await comoPropietario(
      "select 1 from core.recursos_de_auditoria_permanente where recurso = 'bancos.configuracion'",
      [],
    );

    expect(filas).toHaveLength(1);
  });
});

describe('el último cambio de las aprobaciones', () => {
  it('quien aprueba ve el último de cada variable, sin las que no son de aprobación', async () => {
    await poner('bancos.aprobaciones.cheques', { valor: true, motivo: 'Se enciende' });
    await poner('bancos.aprobaciones.cheques', { valor: false, motivo: 'Se apaga' });
    await poner('bancos.cuentas.permitir_sobregiro', { valor: true, motivo: 'Línea autorizada' });

    const respuesta = await aprobador.get(RUTA_DE_CAMBIOS);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo).toEqual([
      {
        clave: 'bancos.aprobaciones.cheques',
        valorAnterior: true,
        valorVigente: false,
        motivo: 'Se apaga',
        usuarioNombre: expect.any(String),
        cambiadoEn: expect.any(String),
      },
    ]);
  });

  it('sin el permiso de aprobar no se ve', async () => {
    expect((await sinAprobar.get(RUTA_DE_CAMBIOS)).estado).toBe(403);
  });
});
