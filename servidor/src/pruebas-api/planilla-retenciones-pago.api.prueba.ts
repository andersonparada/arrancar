/** PL-EMB-1, paso 5b (§43.16 G, «5b, pagar»): quién paga, cuánto, con qué medio y qué queda escrito. */
import { beforeAll, describe, expect, it } from 'vitest';
import { NIVELES_DE_PRUEBA, SIN_APROBACIONES, fijarAprobaciones } from './soporte/aprobaciones-de-bancos.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { codigoDe } from './planilla-embargos-reintegro.soporte.js';
import {
  RUTA_DE_PAGOS_DE_RETENCIONES as PAGOS,
  lineasPorPagar,
  porTransferencia,
  prepararPagoDeRetencion,
  usuarioDeRetenciones,
} from './planilla-retenciones-pago.soporte.js';

const entorno = usarEntornoApi();
const MOTIVO = 'No hay otra persona en la finca';
let base: Awaited<ReturnType<typeof prepararPagoDeRetencion>>;

beforeAll(async () => {
  base = await prepararPagoDeRetencion(entorno, 'Pago de retenciones');
});

const intentar = (cuerpo: Record<string, unknown> = {}, cliente = base.cajero) =>
  cliente.post(PAGOS, porTransferencia(base, [base.linea.id], cuerpo));

const mensajeDe = (respuesta: { cuerpo: unknown }) =>
  (respuesta.cuerpo as { error?: { mensaje: string } }).error?.mensaje;

describe('antes de pagar', () => {
  it('rechaza quien registró la orden o aprobó la planilla, y con «avisar» pide el motivo', async () => {
    const registro = await intentar({}, base.cuenta.propietario);
    expect(codigoDe(registro)).toBe('paga_otra_persona');
    expect(mensajeDe(registro)).toContain('registró la orden');

    await base.separacion('avisar');
    expect(codigoDe(await intentar({}, base.cuenta.propietario))).toBe('falta_motivo_de_separacion');
    await base.separacion('bloquear');
  });

  it('con aprobaciones de Bancos no hay excepción, aunque la empresa permita avisar', async () => {
    const fijar = (valores: Record<string, unknown>) => fijarAprobaciones(entorno, base.cuenta.empresaId, valores);
    await base.separacion('avisar');
    await fijar({ notas_de_debito: true, niveles: NIVELES_DE_PRUEBA });

    const respuesta = await intentar({ motivoDeSeparacion: MOTIVO }, base.cuenta.propietario);

    expect(codigoDe(respuesta)).toBe('paga_otra_persona');
    expect(mensajeDe(respuesta)).toContain('no hay excepción');
    await fijar(SIN_APROBACIONES);
    await base.separacion('bloquear');
  });

  it('con Bancos encendido el dinero sale por banco y pide la cuenta', async () => {
    const sinBanco = await intentar({ forma: 'sin_banco', medioReal: 'efectivo', pagador: 'La oficina' });
    expect(codigoDe(sinBanco)).toBe('pago_sin_banco_con_bancos_activo');
    expect(codigoDe(await intentar({ cuentaBancariaId: null }))).toBe('pago_de_retencion_invalido');
  });

  it('la fecha no puede ser anterior al pago de la planilla ni futura', async () => {
    expect(codigoDe(await intentar({ fecha: '2026-03-02' }))).toBe('pago_con_fecha_invalida');
    expect((await intentar({ fecha: '2099-01-01' })).estado).toBe(400);
  });

  it('sin permiso de pagar, sin ver embargos o fuera del alcance no paga', async () => {
    const soloVe = await usuarioDeRetenciones(entorno, {
      base,
      nombres: 'Mira',
      permisos: ['planilla.retenciones.ver', 'planilla.montos.ver'],
    });
    const lejano = await usuarioDeRetenciones(entorno, {
      base,
      nombres: 'Lejano',
      permisos: ['planilla.retenciones.pagar', 'planilla.montos.ver', 'planilla.embargos.ver'],
    });

    expect((await intentar({}, soloVe)).estado).toBe(403);
    expect((await intentar({}, lejano)).estado).toBe(404);
  });

  it('si el beneficiario cambió de nombre, hay que guardar otra vez a quién se entrega', async () => {
    const id = base.linea.beneficiario_acreditado_id;
    const [antes] = await comoPropietario<{ nombre_mostrar: string }>(
      `select nombre_mostrar from terceros.terceros where id = $1`,
      [id],
    );
    const poner = (nombre: string) =>
      comoPropietario(`update terceros.terceros set nombre_mostrar = $2 where id = $1`, [id, nombre]);
    await poner('Otro nombre');

    expect(codigoDe(await intentar())).toBe('nombre_del_beneficiario_cambiado');
    await poner(antes!.nombre_mostrar);
  });
});

describe('pagar', () => {
  const clave = '7f9c2a10-1111-4222-8333-444455556666';
  let pago: { id: string; movimientoId: string };

  it('paga lo que no está en disputa con una nota sin nombres, una sola vez aunque se envíe dos', async () => {
    const [primero, segundo] = await Promise.all([
      intentar({ claveDeIdempotencia: clave }),
      intentar({ claveDeIdempotencia: clave }),
    ]);

    expect([primero.estado, segundo.estado]).toEqual([201, 201]);
    expect(segundo.cuerpo.id).toBe(primero.cuerpo.id);
    pago = primero.cuerpo;
    expect(primero.cuerpo).toMatchObject({
      monto: '100.00',
      deEmbargo: true,
      separacion: 'cumplida',
      coincidencias: [],
      estado: 'vigente',
      lineas: [{ lineaId: base.linea.id, monto: '100.00' }],
    });
    const movimientos = await comoPropietario<{ beneficiario: string }>(
      `select beneficiario from bancos.movimientos where id = $1`,
      [pago.movimientoId],
    );
    expect(movimientos[0]!.beneficiario).toMatch(/^EMB-/);
    expect(await lineasPorPagar(base.cajero)).toEqual([]);
  });

  it('otro pedido ya no encuentra qué pagar', async () => {
    expect(codigoDe(await intentar())).toBe('ya_no_esta_en_disputa');
  });

  it('anota el comprobante y deja el rastro', async () => {
    const comprobante = { numero: 'R-25', fecha: '2026-12-01' };
    const anotado = await base.cajero.put(`${PAGOS}/${pago.id}/comprobante`, comprobante);

    expect(anotado.cuerpo).toMatchObject({ comprobanteNumero: 'R-25', comprobanteFecha: '2026-12-01' });
    const rastro = await comoPropietario<{ accion: string }>(
      `select accion from core.auditoria where recurso = 'planilla.pagos-de-retenciones' and registro_id = $1`,
      [pago.id],
    );
    expect(rastro.map(({ accion }) => accion).sort()).toEqual(['corregir', 'pagar']);
  });
});
