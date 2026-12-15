/**
 * AB-1: lo que la migración 0041 agrega a Bancos para las aprobaciones: cada check de `solicitudes` rechaza lo
 * prohibido, la aprobación se agrega una sola vez por persona y nunca se cambia, y la seguridad por empresa.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { enTransaccionSegura } from '../modulos/core/compartido/pruebas/en-transaccion-segura.js';
import { aprobacionesDeSolicitudes } from '../modulos/bancos/infraestructura/persistencia/aprobaciones-de-solicitudes.tablas.js';

import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { conceptoGeneral } from './soporte/escenarios-de-bancos.js';
import {
  insertar,
  movimientoCreado,
  prepararSolicitudes,
  restriccionAlInsertar,
  solicitudDeCheque,
  solicitudDeTransferencia,
  type EscenarioDeSolicitudes,
} from './soporte/solicitudes-de-bancos.js';

const entorno = usarEntornoApi();
let e: EscenarioDeSolicitudes;
const resuelta = { resuelta_por: crypto.randomUUID(), resuelta_en: new Date() };

beforeAll(async () => {
  e = await prepararSolicitudes(entorno, 'ab');
});

describe('bancos.solicitudes: datos según el tipo', () => {
  it('acepta una solicitud de cada tipo', async () => {
    await expect(insertar(solicitudDeCheque())).resolves.toBeTruthy();
    await expect(insertar({ ...solicitudDeCheque(), tipo: 'nota_de_debito', chequera_id: null })).resolves.toBeTruthy();
    await expect(insertar(solicitudDeTransferencia())).resolves.toBeTruthy();
  });

  it('el estado nace «solicitada» y el beneficiario normalizado lo calcula la base', async () => {
    const id = await insertar({ ...solicitudDeCheque(), beneficiario: 'JUAN PEREZ' });
    const [fila] = await comoPropietario<{ estado: string; beneficiario_para_comparar: string }>(
      'select estado, beneficiario_para_comparar from bancos.solicitudes where id = $1',
      [id],
    );
    expect(fila!.estado).toBe('solicitada');
    const [otro] = await comoPropietario<{ beneficiario_para_comparar: string }>(
      `select bancos.nombre_para_comparar('Juan Pérez') as beneficiario_para_comparar`,
      [],
    );
    expect(fila!.beneficiario_para_comparar).toBe(otro!.beneficiario_para_comparar);
  });

  it('el tipo debe ser conocido', async () => {
    expect(await restriccionAlInsertar({ ...solicitudDeCheque(), tipo: 'credito', chequera_id: null })).toBe(
      'solicitudes_tipo_valido',
    );
  });

  it('la cuenta destino va solo en la transferencia y es distinta de la de origen', async () => {
    const destino = 'solicitudes_destino_segun_tipo';
    expect(await restriccionAlInsertar({ ...solicitudDeTransferencia(), cuenta_destino_id: null })).toBe(destino);
    expect(await restriccionAlInsertar({ ...solicitudDeCheque(), cuenta_destino_id: e.destinoId })).toBe(destino);
    expect(await restriccionAlInsertar({ ...solicitudDeTransferencia(), cuenta_destino_id: e.origenId })).toBe(destino);
  });

  it('la chequera es obligatoria en el cheque y no existe en los demás tipos', async () => {
    const chequera = 'solicitudes_chequera_segun_tipo';
    expect(await restriccionAlInsertar({ ...solicitudDeCheque(), chequera_id: null })).toBe(chequera);
    expect(await restriccionAlInsertar({ ...solicitudDeCheque(), tipo: 'nota_de_debito' })).toBe(chequera);
  });

  it('el beneficiario es obligatorio (1 a 150, sin espacios a los lados) salvo en la transferencia', async () => {
    const beneficiario = 'solicitudes_beneficiario_segun_tipo';
    for (const malo of [null, '', ' Juan', 'Juan ', 'x'.repeat(151)])
      expect(await restriccionAlInsertar({ ...solicitudDeCheque(), beneficiario: malo })).toBe(beneficiario);
    expect(await restriccionAlInsertar({ ...solicitudDeCheque(), beneficiario: 'x'.repeat(150) })).toBeNull();
    expect(await restriccionAlInsertar({ ...solicitudDeTransferencia(), beneficiario: 'Alguien' })).toBe(beneficiario);
  });

  it('el concepto es obligatorio en el cheque y la nota, y opcional en la transferencia', async () => {
    const concepto = 'solicitudes_concepto_segun_tipo';
    expect(await restriccionAlInsertar({ ...solicitudDeCheque(), concepto_id: null })).toBe(concepto);
    expect(await restriccionAlInsertar({ ...solicitudDeTransferencia(), concepto_id: e.conceptoId })).toBeNull();
  });

  it('el concepto debe ser de la misma empresa', async () => {
    const ajenoId = await conceptoGeneral(e.otra.propietario);
    expect(await restriccionAlInsertar({ ...solicitudDeCheque(), concepto_id: ajenoId })).toBe(
      'solicitudes_concepto_de_la_empresa_fk',
    );
  });

  it('«no negociable» y «para abono en cuenta» son solo del cheque', async () => {
    const nota = { ...solicitudDeCheque(), tipo: 'nota_de_debito', chequera_id: null };
    expect(await restriccionAlInsertar({ ...nota, no_negociable: true })).toBe('solicitudes_no_negociable_solo_cheque');
    expect(await restriccionAlInsertar({ ...nota, para_abono_en_cuenta: true })).toBe(
      'solicitudes_abono_en_cuenta_solo_cheque',
    );
    expect(
      await restriccionAlInsertar({ ...solicitudDeCheque(), no_negociable: true, para_abono_en_cuenta: true }),
    ).toBeNull();
  });
});

describe('bancos.solicitudes: montos, número y estado', () => {
  it('el monto es positivo, el acumulado lo incluye y los aprobadores son uno o dos', async () => {
    expect(await restriccionAlInsertar({ ...solicitudDeCheque(), monto: '0' })).toBe('solicitudes_monto_positivo');
    expect(await restriccionAlInsertar({ ...solicitudDeCheque(), monto_en_quetzales: '0' })).toBe(
      'solicitudes_monto_en_quetzales_positivo',
    );
    expect(await restriccionAlInsertar({ ...solicitudDeCheque(), acumulado_al_solicitar: '99.99' })).toBe(
      'solicitudes_acumulado_incluye_el_monto',
    );
    for (const malo of [0, 3])
      expect(await restriccionAlInsertar({ ...solicitudDeCheque(), aprobaciones_requeridas: malo })).toBe(
        'solicitudes_aprobaciones_requeridas_validas',
      );
    expect(await restriccionAlInsertar({ ...solicitudDeCheque(), aprobaciones_requeridas: 2 })).toBeNull();
  });

  it('el número es único por empresa y año', async () => {
    const base = solicitudDeCheque();
    await insertar(base);
    expect(await restriccionAlInsertar(base)).toBe('solicitudes_numero_unico');
    expect(await restriccionAlInsertar({ ...base, anio_de_numero: 2026 })).toBeNull();
  });

  it('el estado debe ser conocido', async () => {
    expect(await restriccionAlInsertar({ ...solicitudDeCheque(), estado: 'pendiente' })).toBe(
      'solicitudes_estado_valido',
    );
  });

  it('solo la solicitud abierta carece de quién resolvió, y las dos columnas van juntas', async () => {
    const resolucion = 'solicitudes_resolucion_de_su_estado';
    const motivo = { motivo: 'No procede' };
    expect(await restriccionAlInsertar({ ...solicitudDeCheque(), estado: 'rechazada', ...motivo })).toBe(resolucion);
    expect(await restriccionAlInsertar({ ...solicitudDeCheque(), ...resuelta })).toBe(resolucion);
    expect(await restriccionAlInsertar({ ...solicitudDeCheque(), resuelta_por: resuelta.resuelta_por })).toBe(
      resolucion,
    );
    expect(
      await restriccionAlInsertar({ ...solicitudDeCheque(), estado: 'rechazada', ...resuelta, ...motivo }),
    ).toBeNull();
  });

  it('rechazar o cancelar exige motivo de 1 a 300 y las demás no lo llevan', async () => {
    const motivo = 'solicitudes_motivo_de_su_estado';
    for (const estado of ['rechazada', 'cancelada']) {
      const base = { ...solicitudDeCheque(), estado, ...resuelta };
      for (const malo of [null, '   ', 'x'.repeat(301)])
        expect(await restriccionAlInsertar({ ...base, motivo: malo })).toBe(motivo);
      expect(await restriccionAlInsertar({ ...base, motivo: 'x'.repeat(300) })).toBeNull();
    }
    expect(await restriccionAlInsertar({ ...solicitudDeCheque(), motivo: 'sobra' })).toBe(motivo);
  });

  it('aprobada lleva su movimiento (cheque y nota) o su transferencia, y solo ella', async () => {
    const resultado = 'solicitudes_resultado_de_su_estado';
    const aprobada = { ...resuelta, estado: 'aprobada' };
    expect(await restriccionAlInsertar({ ...solicitudDeCheque(), ...aprobada })).toBe(resultado);
    expect(await restriccionAlInsertar({ ...solicitudDeCheque(), movimiento_id: await movimientoCreado() })).toBe(
      resultado,
    );
    const conMovimiento = { ...solicitudDeCheque(), ...aprobada, movimiento_id: await movimientoCreado() };
    expect(await restriccionAlInsertar(conMovimiento)).toBeNull();
    expect(
      await restriccionAlInsertar({
        ...solicitudDeTransferencia(),
        ...aprobada,
        movimiento_id: await movimientoCreado(),
      }),
    ).toBe(resultado);
  });

  it('un movimiento resuelve una sola solicitud', async () => {
    const movimientoId = await movimientoCreado();
    const aprobada = { ...solicitudDeCheque(), ...resuelta, estado: 'aprobada', movimiento_id: movimientoId };
    await insertar(aprobada);
    expect(await restriccionAlInsertar({ ...aprobada, numero: solicitudDeCheque().numero })).toBe(
      'solicitudes_movimiento_unico',
    );
  });

  it('la referencia del banco se registra solo en notas y transferencias aprobadas, con quién y cuándo', async () => {
    const ejecutada = 'solicitudes_ejecutada_solo_aprobada';
    const registro = { ejecutada_en: new Date(), ejecutada_por: crypto.randomUUID() };
    const nota = { ...solicitudDeCheque(), tipo: 'nota_de_debito', chequera_id: null };
    const aprobada = { ...nota, ...resuelta, estado: 'aprobada' };
    expect(await restriccionAlInsertar({ ...nota, ...registro })).toBe(ejecutada);
    expect(
      await restriccionAlInsertar({
        ...aprobada,
        movimiento_id: await movimientoCreado('debito'),
        ejecutada_en: new Date(),
      }),
    ).toBe(ejecutada);
    const cheque = { ...solicitudDeCheque(), ...resuelta, estado: 'aprobada', movimiento_id: await movimientoCreado() };
    expect(await restriccionAlInsertar({ ...cheque, ...registro })).toBe(ejecutada);
    expect(
      await restriccionAlInsertar({ ...aprobada, movimiento_id: await movimientoCreado('debito'), ...registro }),
    ).toBeNull();
  });
});

describe('bancos.aprobaciones_de_solicitudes', () => {
  const aprobar = (solicitudId: string, usuarioId: string, empresaId = e.cuenta.empresaId) =>
    comoPropietario(
      'insert into bancos.aprobaciones_de_solicitudes (solicitud_id, empresa_id, usuario_id) values ($1, $2, $3)',
      [solicitudId, empresaId, usuarioId],
    );

  it('la misma persona no aprueba dos veces, pero dos personas distintas sí', async () => {
    const solicitudId = await insertar({ ...solicitudDeCheque(), aprobaciones_requeridas: 2 });
    const primero = crypto.randomUUID();
    await aprobar(solicitudId, primero);
    await expect(aprobar(solicitudId, primero)).rejects.toMatchObject({
      constraint: 'aprobaciones_de_solicitudes_pkey',
    });
    await expect(aprobar(solicitudId, crypto.randomUUID())).resolves.toBeDefined();
  });

  it('la aprobación es de la empresa de la solicitud', async () => {
    const solicitudId = await insertar(solicitudDeCheque());
    await expect(aprobar(solicitudId, crypto.randomUUID(), e.otra.empresaId)).rejects.toMatchObject({
      constraint: 'aprobaciones_de_la_solicitud_de_la_empresa_fk',
    });
  });

  it('solo se agrega y se lee dentro de la empresa: ni cambiar, ni borrar, ni ver las ajenas', async () => {
    const solicitudId = await insertar(solicitudDeCheque());
    await aprobar(solicitudId, crypto.randomUUID());
    const usuarioId = crypto.randomUUID();
    const propias = { empresaId: e.cuenta.empresaId, cuentaId: e.cuenta.cuentaId, usuarioId };
    const deLaOtra = { empresaId: e.otra.empresaId, cuentaId: e.otra.cuentaId, usuarioId };
    const tabla = aprobacionesDeSolicitudes;

    expect((await enTransaccionSegura(propias, (tx) => tx.select().from(tabla))).length).toBeGreaterThan(0);
    expect(await enTransaccionSegura(deLaOtra, (tx) => tx.select().from(tabla))).toEqual([]);
    const cambiadas = await enTransaccionSegura(propias, (tx) =>
      tx.update(tabla).set({ usuarioId: crypto.randomUUID() }).returning(),
    );
    expect(cambiadas).toEqual([]);
    expect(await enTransaccionSegura(propias, (tx) => tx.delete(tabla).returning())).toEqual([]);
  });
});

describe('bancos.solicitudes: seguridad por empresa', () => {
  it('cada empresa ve solo las suyas', async () => {
    await insertar(solicitudDeCheque());
    const usuarioId = crypto.randomUUID();
    const { solicitudes } = await import('../modulos/bancos/infraestructura/persistencia/solicitudes.tablas.js');
    const deLaOtra = { empresaId: e.otra.empresaId, cuentaId: e.otra.cuentaId, usuarioId };
    expect(await enTransaccionSegura(deLaOtra, (tx) => tx.select().from(solicitudes))).toEqual([]);
  });
});
