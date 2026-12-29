import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Operador } from '../modulos/core/compartido/aplicacion/operador.js';
import { dependenciasCompartidas } from '../modulos/core/compartido/infraestructura/dependencias-compartidas.js';
import { casosDeBandeja } from '../modulos/facturacion-fel/composicion/bandeja.js';
import { certificarDeMentira } from '../modulos/facturacion-fel/infraestructura/certificadores/simulador/certificacion-simulada.js';
import { filaDe, MotorDePrueba, pasaUnaHora, vaciarSolicitudes } from './facturacion-fel-motor.soporte.js';
import {
  emitir,
  fincaDePractica,
  operadorDeLaFinca,
  solicitudAMano,
  type FincaDePractica,
} from './facturacion-fel.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let finca: FincaDePractica;
let ajena: FincaDePractica;
let revisora: Operador;
let motor: MotorDePrueba;

const bandeja = () => casosDeBandeja(dependenciasCompartidas());

const filasDe = async (operador: Operador) => (await bandeja().listar.ejecutar(operador, {})).solicitudes;

beforeAll(async () => {
  finca = await fincaDePractica(entorno, { usuario: 'felbandeja', nit: '1234567-9' });
  ajena = await fincaDePractica(entorno, { usuario: 'felmirona', nit: '7654321-8' });
  await crearUsuarioConPermisos(entorno, finca, { nombres: 'Rosa', apellidos: 'Revisa', permisos: [] });
  const [otra] = await comoPropietario<{ id: string }>(
    'select usuario_id as id from core.empresa_usuarios where empresa_id = $1 and usuario_id <> $2',
    [finca.empresaId, finca.usuarioId],
  );
  revisora = { ...operadorDeLaFinca(finca), usuarioId: otra!.id };
  await darPermisoDeResolver(revisora.usuarioId);
});

const darPermisoDeResolver = (usuarioId: string) =>
  comoPropietario(
    `insert into core.usuario_permisos (cuenta_id, usuario_id, permiso)
     values ($1, $2, 'facturacion-fel.solicitudes.resolver')`,
    [finca.cuentaId, usuarioId],
  );

beforeEach(async () => {
  await vaciarSolicitudes();
  motor = new MotorDePrueba();
});

/** Deja una solicitud «en revisión» y devuelve su id. */
async function sinRespuesta(): Promise<string> {
  const { solicitudId } = await emitir(finca);
  motor.certificador.sinDevolverElOriginal();
  motor.certificador.elegirRespuesta(finca.nit, 'se_corta_antes_de_certificar');
  await motor.vuelta();
  await pasaUnaHora();
  await motor.vuelta();
  return solicitudId;
}

const xmlCertificadoDe = async (solicitudId: string, { alterado = false } = {}) => {
  const [fila] = await comoPropietario<{ xml: string }>(
    'select xml_enviado as xml from facturacion_fel.contenidos_de_solicitud where solicitud_id = $1',
    [solicitudId],
  );
  return Buffer.from(certificarDeMentira(fila!.xml, solicitudId, alterado).xml);
};

describe('bandeja de facturas por certificar', () => {
  it('sus permisos se ofrecen al armar roles, y sin el permiso no se entra', async () => {
    const asignables = await finca.propietario.get('/api/permisos');
    expect(JSON.stringify(asignables.cuerpo)).toContain('facturacion-fel.solicitudes.resolver');

    const cajera = await crearUsuarioConPermisos(entorno, finca, {
      nombres: 'Carla',
      apellidos: 'Caja',
      permisos: [],
    });
    expect((await cajera.get('/api/facturacion-fel/solicitudes')).estado).toBe(403);
    expect((await cajera.get('/api/facturacion-fel/aviso')).estado).toBe(403);
  });

  it('dice qué se puede hacer con cada una y cuándo se vuelve a intentar', async () => {
    await emitir(finca);

    const [propia] = await filasDe(operadorDeLaFinca(finca));

    expect(propia).toMatchObject({
      autoaprobada: false,
      puede: { reintentar: true, resolver: null, subirXml: false, reenviarDesde: null },
    });
    expect(propia!.proximoIntentoEn).toBeInstanceOf(Date);
  });

  it('el aviso general aparece cuando algo lleva demasiado sin certificar o la conexión está detenida', async () => {
    const aviso = () => bandeja().aviso.ejecutar(revisora);
    await emitir(finca);
    expect((await aviso()).aviso).toBeNull();

    await comoPropietario(`update facturacion_fel.solicitudes set creado_en = now() - interval '31 minutes'`, []);
    expect((await aviso()).aviso).toMatchObject({ causa: 'demora', pendientes: 1 });

    const detener = `update facturacion_fel.conexiones set detenida_en = $1, motivo_de_detencion = $2 where empresa_id = $3`;
    await comoPropietario(detener, [new Date(), 'credencial', finca.empresaId]);
    expect((await aviso()).aviso).toMatchObject({ causa: 'credencial' });
    expect((await bandeja().aviso.ejecutar(operadorDeLaFinca(ajena))).aviso).toBeNull();
    await comoPropietario(detener, [null, null, finca.empresaId]);
  });

  it('lista sin cliente ni monto y solo lo de la empresa', async () => {
    const { solicitudId } = await emitir(finca);

    const lista = await filasDe(revisora);

    expect(lista.map((una) => una.id)).toEqual([solicitudId]);
    expect(lista[0]).toMatchObject({ estado: 'pendiente', solicitadaPor: 'felbandeja', conexion: 'Simulada' });
    expect(JSON.stringify(lista)).not.toContain('Cliente de Prueba');
    expect(await filasDe(operadorDeLaFinca(ajena))).toEqual([]);
    await expect(bandeja().obtener.ejecutar(operadorDeLaFinca(ajena), { solicitudId })).rejects.toMatchObject({
      codigo: 'no_encontrado',
    });
  });

  it('lo que falta por resolver no lo desplazan 200 terminadas posteriores, y el aviso lo cuenta', async () => {
    const solicitudId = await sinRespuesta();
    const terminada = { estado: 'cancelada', clase: 'documento' };
    for (let i = 0; i < 201; i += 1) {
      const nueva = solicitudAMano(finca, terminada);
      await comoPropietario(nueva.sql, nueva.parametros);
    }

    const { solicitudes, hayMasTerminadas } = await bandeja().listar.ejecutar(revisora, {});

    expect(solicitudes).toHaveLength(201);
    expect(solicitudes[0]).toMatchObject({ id: solicitudId, estado: 'en_revision' });
    expect(hayMasTerminadas).toBe(true);
    expect((await bandeja().aviso.ejecutar(revisora)).aviso).toMatchObject({ causa: 'revision', porRevisar: 1 });
  });

  it('con la conexión detenida lo pendiente pide reanudar y no se deja reintentar', async () => {
    const { solicitudId } = await emitir(finca);
    const detener = `update facturacion_fel.conexiones set detenida_en = $1, motivo_de_detencion = $2 where empresa_id = $3`;
    await comoPropietario(detener, [new Date(), 'a_mano', finca.empresaId]);

    const [fila] = await filasDe(revisora);
    const reintento = bandeja().reintentar.ejecutar(revisora, { solicitudId });

    expect(fila!.puede).toMatchObject({ reintentar: false, esperaReanudar: true });
    await expect(reintento).rejects.toMatchObject({ codigo: 'conexion_detenida' });
    await comoPropietario(detener, [null, null, finca.empresaId]);
  });

  it('reintentar quita la espera; lo ya terminado no se reintenta', async () => {
    const { solicitudId } = await emitir(finca);
    motor.certificador.elegirRespuesta(finca.nit, 'tarda');
    await motor.vuelta();

    await bandeja().reintentar.ejecutar(revisora, { solicitudId });
    expect(await motor.tomar()).toHaveLength(1);
    await expect(bandeja().reintentar.ejecutar(revisora, { solicitudId })).rejects.toMatchObject({
      codigo: 'solicitud_ya_resuelta',
    });
  });

  it('reenviar: otra persona, con margen, y sale con la misma referencia', async () => {
    const solicitudId = await sinRespuesta();
    const propio = bandeja().reenviar.ejecutar(operadorDeLaFinca(finca), { solicitudId, motivo: 'Ya revisé' });
    await expect(propio).rejects.toMatchObject({ codigo: 'no_resuelve_lo_propio' });

    await bandeja().reenviar.ejecutar(revisora, { solicitudId });
    await motor.vuelta();
    await motor.vuelta();

    expect((await filaDe(solicitudId)).estado).toBe('certificada');
    expect(motor.certificador.emisiones).toEqual([solicitudId, solicitudId]);
  });

  it('recién enviada no se reenvía todavía', async () => {
    const solicitudId = await sinRespuesta();
    await comoPropietario('update facturacion_fel.solicitudes set enviada_en = now()', []);

    await expect(bandeja().reenviar.ejecutar(revisora, { solicitudId })).rejects.toMatchObject({
      codigo: 'solicitud_en_curso',
    });
  });

  it('subir el XML: rechaza otro y con el bueno queda certificada como captura manual', async () => {
    const solicitudId = await sinRespuesta();
    const bueno = await xmlCertificadoDe(solicitudId);
    const otro = await xmlCertificadoDe(solicitudId, { alterado: true });

    await expect(bandeja().subirXml.ejecutar(revisora, { solicitudId, xml: otro })).rejects.toMatchObject({
      codigo: 'xml_no_coincide',
    });
    await bandeja().subirXml.ejecutar(revisora, { solicitudId, xml: bueno });
    await motor.vuelta();

    expect(await filaDe(solicitudId)).toMatchObject({ estado: 'certificada', captura: 'manual' });
    expect(motor.recibidas).toMatchObject([{ solicitudId, captura: 'manual' }]);
  });

  it('lo que no coincide no se reenvía', async () => {
    const { solicitudId } = await emitir(finca);
    motor.certificador.elegirRespuesta(finca.nit, 'xml_distinto');
    await motor.vuelta();
    await pasaUnaHora();

    await expect(bandeja().reenviar.ejecutar(revisora, { solicitudId })).rejects.toMatchObject({
      codigo: 'solicitud_ya_resuelta',
    });
    const detalle = await bandeja().obtener.ejecutar(revisora, { solicitudId });
    expect(detalle).toMatchObject({ motivoDeRevision: 'no_coincide', historial: [{ accion: 'enviar' }] });
  });

  it('dos «No salió» a la vez: solo uno autoriza el reenvío', async () => {
    const solicitudId = await sinRespuesta();
    const pedir = () => bandeja().reenviar.ejecutar(revisora, { solicitudId });

    const resultados = await Promise.allSettled([pedir(), pedir()]);

    expect(resultados.map((uno) => uno.status).sort()).toEqual(['fulfilled', 'rejected']);
    expect(resultados.find((uno) => uno.status === 'rejected')).toMatchObject({
      reason: { codigo: 'solicitud_ya_resuelta' },
    });
  });

  it('en la empresa de práctica soporte sí puede resolver (excepción fija)', async () => {
    const solicitudId = await sinRespuesta();
    const porSoporte = bandeja().reenviar.ejecutar({ ...revisora, esSuperacceso: true }, { solicitudId });

    await expect(porSoporte).resolves.toBeUndefined();
  });

  it('sin otra persona que pueda resolver, quien facturó lo hace con motivo y queda autoaprobada', async () => {
    const solicitudId = await sinRespuesta();
    await comoPropietario('delete from core.usuario_permisos where usuario_id = $1', [revisora.usuarioId]);
    const propio = operadorDeLaFinca(finca);

    await expect(bandeja().reenviar.ejecutar(propio, { solicitudId })).rejects.toMatchObject({
      codigo: 'motivo_obligatorio',
    });
    await bandeja().reenviar.ejecutar(propio, { solicitudId, motivo: 'Ya revisé' });

    const [rastro] = await comoPropietario<{ anterior: { autoaprobada: boolean } }>(
      `select anterior from core.auditoria where registro_id = $1 and accion = 'confirmar'`,
      [solicitudId],
    );
    expect(rastro!.anterior.autoaprobada).toBe(true);
    expect((await bandeja().obtener.ejecutar(propio, { solicitudId })).autoaprobada).toBe(true);
    await darPermisoDeResolver(revisora.usuarioId);
  });
});
