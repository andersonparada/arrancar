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
  await trabajarEn(cuenta.empresaId);
});

const trabajarEn = (empresaId: string) => entorno.soporte.put('/api/sesion/empresa-activa', { empresaId });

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
  it('quien aprueba ve una entrada por variable, de la más reciente, sin las que no son de aprobación', async () => {
    await poner('bancos.aprobaciones.cheques', { valor: true, motivo: 'Se enciende' });
    await poner('bancos.aprobaciones.cheques', { valor: false, motivo: 'Se apaga' });
    await poner('bancos.aprobaciones.transferencias', { valor: true, motivo: 'También las transferencias' });
    await poner('bancos.cuentas.permitir_sobregiro', { valor: true, motivo: 'Línea autorizada' });

    const respuesta = await aprobador.get(RUTA_DE_CAMBIOS);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo).toEqual([
      expect.objectContaining({ clave: 'bancos.aprobaciones.transferencias', motivo: 'También las transferencias' }),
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

  it('no ve los cambios de otra empresa de la misma cuenta, aunque sean posteriores', async () => {
    const antes = (await aprobador.get(RUTA_DE_CAMBIOS)).cuerpo;
    const hermana = await cuenta.propietario.post('/api/empresas', { nombre: 'Hermana de controles' });
    expect(hermana.estado, JSON.stringify(hermana.cuerpo)).toBe(201);
    await trabajarEn(hermana.cuerpo.id);
    await poner('bancos.aprobaciones.cheques', { valor: true, motivo: 'Cheques de la hermana' });
    await poner('bancos.aprobaciones.notas_de_debito', { valor: true, motivo: 'Notas de la hermana' });

    expect((await aprobador.get(RUTA_DE_CAMBIOS)).cuerpo).toEqual(antes);
    await trabajarEn(cuenta.empresaId);
  });

  it('sin el permiso de aprobar no se ve', async () => {
    expect((await sinAprobar.get(RUTA_DE_CAMBIOS)).estado).toBe(403);
  });
});

describe('guardar lo mismo no tapa el cambio que sí modificó lo que rige', () => {
  const CHEQUES = 'bancos.aprobaciones.cheques';
  const NIVELES = 'bancos.aprobaciones.niveles';
  let otra: CuentaDePrueba;

  const cambios = async () => (await otra.propietario.get(RUTA_DE_CAMBIOS)).cuerpo;
  const heredar = (clave: string, motivo: string) =>
    entorno.soporte.delete(`/api/configuracion/${clave}?nivel=empresa&motivo=${encodeURIComponent(motivo)}`);
  const motivos = async (clave: string) =>
    (
      await comoPropietario(
        `select motivo from core.auditoria
          where recurso = 'bancos.configuracion' and registro_id = $1 and empresa_id = $2 order by creado_en, id`,
        [clave, otra.empresaId],
      )
    ).map((fila) => (fila as { motivo: string }).motivo);

  async function empresaNueva(usuario: string): Promise<void> {
    otra = await darDeAltaCuenta(entorno, { nombre: usuario, usuario, modulos: ['bancos'] });
    await trabajarEn(otra.empresaId);
  }

  it('volver a guardar «No» y volver a heredar no esconden quién la apagó, y la auditoría conserva todo', async () => {
    await empresaNueva('propapagada');
    await poner(CHEQUES, { valor: true, motivo: 'Se enciende' });
    await poner(CHEQUES, { valor: false, motivo: 'Se apaga' });
    await poner(CHEQUES, { valor: false, motivo: 'Otra vez' });
    expect((await heredar(CHEQUES, 'Se hereda')).estado).toBe(204);

    expect(await cambios()).toMatchObject([{ clave: CHEQUES, motivo: 'Se apaga', valorVigente: false }]);
    expect(await motivos(CHEQUES)).toEqual(['Se enciende', 'Se apaga', 'Otra vez', 'Se hereda']);
  });

  it('apagada al volver a heredar, guardar después «No» tampoco la esconde', async () => {
    await empresaNueva('propheredada');
    await poner(CHEQUES, { valor: true, motivo: 'Se enciende' });
    await heredar(CHEQUES, 'Se apaga heredando');
    await poner(CHEQUES, { valor: false, motivo: 'Otra vez' });

    expect(await cambios()).toMatchObject([{ motivo: 'Se apaga heredando' }]);
  });

  it('si nunca se encendió, guardar «No» no muestra nada', async () => {
    await empresaNueva('propnunca');
    expect((await poner(CHEQUES, { valor: false, motivo: 'Por si acaso' })).estado).toBe(204);

    expect(await cambios()).toEqual([]);
    expect(await motivos(CHEQUES)).toEqual(['Por si acaso']);
  });

  it('«0500.00» queda «500.00», y volver a guardarlo no cuenta como cambio', async () => {
    await empresaNueva('propmontos');
    await poner(NIVELES, { valor: [{ desde: '0500.00', aprobadores: 1 }], motivo: 'Desde quinientos' });
    await poner(NIVELES, { valor: [{ desde: '500.00', aprobadores: 1 }], motivo: 'Igual' });
    await poner(NIVELES, { valor: [{ desde: '00500.00', aprobadores: 1 }], motivo: 'Igual otra vez' });

    expect(await cambios()).toMatchObject([
      { motivo: 'Desde quinientos', valorVigente: [{ desde: '500.00', aprobadores: 1 }] },
    ]);
    expect(await motivos(NIVELES)).toHaveLength(3);
  });
});
