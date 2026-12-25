/** PL-EMB-1, paso 5a (§43.16 G): quién paga, qué se libera y con qué resolución se termina una orden. */
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  anularPago,
  autorizar,
  como,
  limpiar,
  pagar,
  prepararRetencion,
  quien,
  registrar,
  solicitarLiberacion,
  type Retencion,
} from './planilla-retenciones.soporte.js';

const entorno = usarEntornoApi();
let base: Retencion;
let propietarioId: string;

beforeAll(async () => {
  base = await prepararRetencion(entorno, 'Separacion de retenciones');
  const [fila] = await comoPropietario<{ creado_por: string }>(
    'select creado_por from planilla.descuentos_programados where id = $1',
    [base.embargoId],
  );
  propietarioId = fila!.creado_por;
});
beforeEach(() => limpiar(base));

/** Marca la línea como disputada, con su disputa entera, como si la hubiera medido el cálculo. */
const disputada = { renglones: [{ monto: '40.00', disputa: '40.00' }] };

const liberada = async (usuarioId = quien.otra) => {
  const solicitud = await solicitarLiberacion(base, await registrar(base), '40.00');
  await autorizar(base, solicitud, { usuarioId });
  return solicitud;
};

const conLiberacion = (autorizacionId: string) => ({ monto: '40.00', disputa: '40.00', autorizacionId });

describe('quién paga la parte sin disputa', () => {
  it('quien registró la orden no paga como cumplida, y con excepción sí', async () => {
    const coincidencias = ['registro_la_orden', 'fijo_el_receptor'];
    const paga = (separacion: string, motivo: string | null) =>
      pagar(base, {
        usuarioId: propietarioId,
        cambios: { coincidencias, separacion, motivo_de_separacion: motivo },
      });

    await expect(paga('cumplida', null)).rejects.toThrow(/paga_otra_persona/);
    await expect(paga('excepcion', 'No hay otra persona en la empresa')).resolves.toBeTruthy();
  });

  it('no hay excepción sin coincidencia', async () => {
    const cambios = { separacion: 'excepcion', motivo_de_separacion: 'No hay otra persona en la empresa' };

    await expect(pagar(base, { cambios })).rejects.toThrow(/separacion_no_corresponde/);
  });
});

describe('liberar', () => {
  it('quien fijó el receptor no autoriza, y sin la casilla tampoco', async () => {
    const solicitud = await solicitarLiberacion(base, await registrar(base), '40.00');

    await expect(autorizar(base, solicitud, { usuarioId: propietarioId })).rejects.toThrow(/fijo_el_receptor/);
    await expect(autorizar(base, solicitud, { revisado: false })).rejects.toThrow(/falta_revisar_el_documento/);
    await expect(autorizar(base, solicitud)).resolves.toHaveLength(1);
  });

  it.each([
    [{ tipo: 'no_pagar' }],
    [{ tipo: 'sobre_lo_retenido', destino_de_lo_retenido: 'devolver_al_trabajador', firmeza: 'consta' }],
  ])('no con %j', async (resolucion) => {
    const id = await registrar(base, resolucion);

    await expect(solicitarLiberacion(base, id, '40.00')).rejects.toThrow(/resolucion_no_favorece/);
  });

  it('no con una anterior a una orden de no pagar', async () => {
    const entrega = await registrar(base);
    await registrar(base, { tipo: 'no_pagar', recibida_el: '2026-03-13' });

    await expect(solicitarLiberacion(base, entrega, '40.00')).rejects.toThrow(/resolucion_no_favorece/);
  });

  it('paga otra persona que la que autorizó, y quien pagó lo liberado no anula su pago', async () => {
    const solicitud = await liberada();
    const renglones = [conLiberacion(solicitud)];

    await expect(pagar(base, { renglones, usuarioId: quien.otra })).rejects.toThrow(/paga_quien_libero/);
    const pagoId = await pagar(base, { renglones });
    await expect(anularPago(base, pagoId)).rejects.toThrow(/anula_otra_persona/);
    await expect(anularPago(base, pagoId, quien.una)).resolves.toHaveLength(1);
  });

  it('la excepción no va junto a lo liberado', async () => {
    const solicitud = await liberada();
    const renglones = [{ monto: '10.00', disputa: '40.00' }, conLiberacion(solicitud)];
    const cambios = {
      coincidencias: ['registro_la_orden', 'fijo_el_receptor'],
      separacion: 'excepcion',
      motivo_de_separacion: 'No hay otra persona en la empresa',
    };

    await expect(pagar(base, { renglones, cambios, usuarioId: propietarioId })).rejects.toThrow(/excepcion_aparte/);
  });

  it('lo que ya no está en disputa no sale como liberado', async () => {
    const solicitud = await liberada();
    const renglones = [{ monto: '40.00', disputa: '0', autorizacionId: solicitud }];

    await expect(pagar(base, { renglones })).rejects.toThrow(/ya_no_esta_en_disputa/);
  });

  it('una liberación con pago vigente no se quita', async () => {
    const solicitud = await liberada();
    await pagar(base, { renglones: [conLiberacion(solicitud)] });
    const quitar = como(base, quien.una, (sql) =>
      sql(`update planilla.autorizaciones_de_embargos set estado = 'sin_efecto' where id = $1`, [solicitud]),
    );

    await expect(quitar).rejects.toThrow(/autorizacion_que_no_se_quita/);
  });

  it('la que dejó de servir no se paga, y no impide pedir otra (C2)', async () => {
    const solicitud = await liberada();
    await registrar(base, { tipo: 'no_pagar', monto_alcanzado: '1.00', recibida_el: '2026-03-13' });

    await expect(pagar(base, disputada)).resolves.toBeTruthy();
    await expect(pagar(base, { renglones: [conLiberacion(solicitud)] })).rejects.toThrow(/liberacion_ya_no_sirve/);
  });
});

describe('cerrar a mano un embargo', () => {
  const terminar = (resolucionId: string | null) =>
    como(base, quien.otra, (sql) =>
      sql(
        `update planilla.descuentos_programados set estado = 'terminado', causa_del_cierre = 'manual',
            motivo = 'El juzgado levantó la orden', resolucion_de_cierre_id = $2 where id = $1`,
        [base.embargoId, resolucionId],
      ),
    );

  it('sin resolución o con una que no manda cesar, no', async () => {
    await expect(terminar(null)).rejects.toThrow(/resolucion_requerida/);
    await expect(terminar(await registrar(base, { tipo: 'no_pagar' }))).rejects.toThrow(/resolucion_requerida/);
    const sinCausa = como(base, quien.otra, (sql) =>
      sql(
        `update planilla.descuentos_programados set estado = 'terminado', causa_del_cierre = 'condonacion',
            motivo = 'El juzgado levantó la orden' where id = $1`,
        [base.embargoId],
      ),
    );
    await expect(sinCausa).rejects.toThrow(/cambio_sin_autorizar/);
  });

  it('con dinero retenido, ni con su levantamiento sin la autorización de otra persona', async () => {
    const levantamiento = await registrar(base, {
      tipo: 'levantamiento',
      destino_de_lo_retenido: 'no_lo_dice',
      firmeza: 'consta',
      deja_de_retener_desde: '2026-03-12',
    });

    await expect(terminar(levantamiento)).rejects.toThrow(/cambio_sin_autorizar/);
  });
});
