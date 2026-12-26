/** PL-EMB-1, paso 6b (§43.16 G): pagar y anular lo liberado, y lo que la ficha dice de quiénes lo hicieron posible. */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario, sinDisparador } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { codigoDe } from './planilla-embargos-reintegro.soporte.js';
import { lineaEnLaLista } from './planilla-embargos-liberacion.soporte.js';
import { pagarLoLiberado, prepararLiberada } from './planilla-retenciones-liberado.soporte.js';
import { RUTA_DE_PAGOS_DE_RETENCIONES as PAGOS, usuarioDeRetenciones } from './planilla-retenciones-pago.soporte.js';

const entorno = usarEntornoApi();
let base: Awaited<ReturnType<typeof prepararLiberada>>;
let pagoId: string;

beforeAll(async () => {
  base = await prepararLiberada(entorno, 'Pagar lo liberado');
});

const movimientoVigente = async (id: string) => {
  const [fila] = await comoPropietario<{ vigente: boolean }>(
    `select m.anulado_en is null and m.revertido_en is null as vigente from bancos.movimientos m
      join planilla.pagos_de_retenciones g on g.movimiento_id = m.id where g.id = $1`,
    [id],
  );
  return fila!.vigente;
};

const usuarioDe = async (cliente: (typeof base)['x']) => (await cliente.get('/api/sesion')).cuerpo.usuario.id as string;

describe('pagar lo liberado', () => {
  it('quien autorizó no lo paga, y la lista se lo dice', async () => {
    const linea = await lineaEnLaLista(base.y, base.linea.id);
    expect(linea.liberada).toMatchObject({
      monto: base.linea.monto,
      puedePagar: false,
      porQueNo: ['paga_quien_libero'],
    });

    expect(codigoDe(await pagarLoLiberado(base, base.y))).toBe('paga_quien_libero');
  });

  it('paga quien registró la orden y puso el receptor, sin excepción y con las coincidencias anotadas', async () => {
    const pagado = await pagarLoLiberado(base, base.x);

    expect(pagado.estado, JSON.stringify(pagado.cuerpo)).toBe(201);
    expect(pagado.cuerpo).toMatchObject({
      monto: base.linea.monto,
      separacion: 'cumplida',
      lineas: [{ lineaId: base.linea.id, monto: base.linea.monto, liberada: true }],
    });
    expect(pagado.cuerpo.coincidencias).toEqual(expect.arrayContaining(['registro_la_orden', 'fijo_el_receptor']));
    pagoId = pagado.cuerpo.id;
    expect(await lineaEnLaLista(base.x, base.linea.id)).toBeUndefined();
  });

  it('quien lo pagó no lo anula y Bancos no cambia; lo anula quien autorizó, y se vuelve a pagar', async () => {
    const suyo = await base.x.post(`${PAGOS}/${pagoId}/anular`, { motivo: 'Se anotó por error' });
    expect(codigoDe(suyo)).toBe('anula_otra_persona');
    expect(await movimientoVigente(pagoId)).toBe(true);

    const anulado = await base.y.post(`${PAGOS}/${pagoId}/anular`, { motivo: 'Se anotó por error' });

    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    const otraVez = await pagarLoLiberado(base, base.x);
    expect(otraVez.estado, JSON.stringify(otraVez.cuerpo)).toBe(201);
    pagoId = otraVez.cuerpo.id;
  });
});

describe('las señales de la ficha', () => {
  it('dice quién registró, quién pagó y quién autorizó, y desde cuándo tiene usuario', async () => {
    // Recién creado, su contraseña se la puso otra persona: también se señala.
    const reciente = await base.x.get(`${PAGOS}/${pagoId}`);
    expect(reciente.cuerpo.senales.autorizaciones[0].contrasenaPuestaPorOtro).toBe(true);
    await sinDisparador('core.auditoria', 'all', () =>
      comoPropietario(
        `update core.auditoria set creado_en = creado_en - interval '60 days'
          where recurso = 'core.usuarios' and accion = 'cambiar_contrasena' and cuenta_id = $1`,
        [base.cuenta.cuentaId],
      ),
    );

    const ficha = await base.y.get(`${PAGOS}/${pagoId}`);

    expect(ficha.cuerpo.senales.registroLaOrden).toBe(ficha.cuerpo.senales.pagadoPor);
    expect(ficha.cuerpo.senales.autorizaciones).toMatchObject([
      { por: 'liberacion', nombre: 'Segunda Persona', contrasenaPuestaPorOtro: false },
    ]);
    // Con su hora: la ficha no puede inventarla a partir del día.
    expect(ficha.cuerpo.senales.autorizaciones[0].autorizadaEl).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/);
    expect(ficha.cuerpo.senales.autorizaciones[0].usuarioDesde).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('señala la contraseña que otra persona le puso antes de autorizar, aunque ya la haya cambiado', async () => {
    const autorizador = await usuarioDe(base.y);
    const cambiar = (autorId: string, haceDias: number) =>
      comoPropietario(
        `insert into core.auditoria (cuenta_id, recurso, registro_id, accion, usuario_id, anterior, creado_en)
         select $1, 'core.usuarios', $2, 'cambiar_contrasena', $3, '{"porSiMismo": false}',
                a.resuelta_en - make_interval(days => $5)
           from planilla.autorizaciones_de_embargos a where a.id = $4`,
        [base.cuenta.cuentaId, autorizador, autorId, base.autorizacionId, haceDias],
      );
    await cambiar(await usuarioDe(base.x), 2);
    await cambiar(autorizador, 1);

    const ficha = await base.x.get(`${PAGOS}/${pagoId}`);

    expect(ficha.cuerpo.senales.autorizaciones[0]).toMatchObject({ contrasenaPuestaPorOtro: true });
    expect(ficha.cuerpo.senales.autorizaciones[0].ultimoCambioDeContrasena).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('no la ve quien no ve embargos', async () => {
    const soloVe = await usuarioDeRetenciones(entorno, {
      base,
      nombres: 'Mira',
      permisos: ['planilla.retenciones.ver', 'planilla.montos.ver'],
    });

    expect((await soloVe.get(`${PAGOS}/${pagoId}`)).estado).toBe(404);
  });
});
