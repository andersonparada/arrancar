/**
 * Prueba de integración contra PostgreSQL de la bandeja de cheques de apertura anulados (AP-4a): las restricciones de
 * la decisión y de la causa, la naturaleza (P-5), el pago sustituto (P-3), los únicos vigentes, la llave del cargo, la
 * RLS y el origen nuevo de `documentos`.
 */
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { grupoConexiones } from '../../../core/base-datos/conexion.js';
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import { chequesDeAperturaAnulados } from './cheques-de-apertura-anulados.tablas.js';
import { cargoDeChequeAnulado } from './cheques-de-apertura-anulados.soporte.js';
import { contextoDe, errorDePostgres, prepararEscenario, type Escenario } from './escenario.soporte.js';
import { prepararBancos } from './movimientos-de-bancos.soporte.js';

let e: Escenario;
let nuevoMovimiento: () => Promise<string>;
const contexto = () => contextoDe(e, e.empresaA1, e.cuentaA);
const crearCargo = (cambios = {}) => cargoDeChequeAnulado(e, contexto(), cambios);

type Decision = typeof chequesDeAperturaAnulados.$inferInsert;
/** Una decisión `reconocida` válida, con su cargo recién creado. */
async function reconocida(cambios: Partial<Decision> = {}): Promise<Decision> {
  const cargo = await crearCargo();
  return {
    empresaId: e.empresaA1,
    movimientoId: await nuevoMovimiento(),
    inversoId: await nuevoMovimiento(),
    decision: 'reconocida',
    proveedorId: e.proveedorA,
    naturaleza: 'proveedor',
    documentoId: cargo.id,
    fecha: '2026-03-12',
    motivo: 'Se debe',
    ...cambios,
  };
}

/** Una decisión `descartada` por la causa dada, sin cargo ni proveedor. */
async function descartada(causa: Decision['causaDeDescarte'], cambios: Partial<Decision> = {}): Promise<Decision> {
  return {
    empresaId: e.empresaA1,
    movimientoId: await nuevoMovimiento(),
    inversoId: await nuevoMovimiento(),
    decision: 'descartada',
    causaDeDescarte: causa,
    fecha: '2026-03-12',
    motivo: 'Ya no se debe',
    ...cambios,
  };
}

const guardar = async (valores: Decision) =>
  (await enTransaccionSegura(contexto(), (tx) => tx.insert(chequesDeAperturaAnulados).values(valores).returning()))[0]!;
const restriccion = async (valores: Promise<Decision> | Decision) =>
  (await errorDePostgres(Promise.resolve(valores).then(guardar)))?.constraint;

beforeAll(async () => {
  e = await prepararEscenario('cuentasporpagarbandeja');
  nuevoMovimiento = await prepararBancos(contexto());
});

afterAll(async () => {
  await grupoConexiones.end();
});

describe('decisión reconocida', () => {
  it('guarda el cargo, el proveedor y la naturaleza', async () => {
    const fila = await guardar(await reconocida({ naturaleza: 'socio' }));

    expect(fila).toMatchObject({
      decision: 'reconocida',
      naturaleza: 'socio',
      estado: 'vigente',
      causaDeDescarte: null,
    });
  });

  it('sin cargo, sin proveedor o sin naturaleza falla; con causa de descarte también', async () => {
    expect(await restriccion(reconocida({ documentoId: null }))).toBe('cheques_anulados_cargo_de_su_decision');
    expect(await restriccion(reconocida({ proveedorId: null, documentoId: null }))).toBeDefined();
    expect(await restriccion(reconocida({ naturaleza: null }))).toBe('cheques_anulados_naturaleza_de_su_deuda');
    expect(await restriccion(reconocida({ naturaleza: 'banco' as never }))).toBe(
      'cheques_anulados_naturaleza_de_su_deuda',
    );
    expect(await restriccion(reconocida({ causaDeDescarte: 'no_se_debe' }))).toBe(
      'cheques_anulados_causa_de_su_decision',
    );
  });

  it('sin proveedor falla aunque haya cargo (el cargo es del proveedor de la decisión)', async () => {
    expect(await restriccion(reconocida({ proveedorId: null }))).toBe('cheques_anulados_proveedor_de_su_deuda');
    expect(await restriccion(reconocida({ proveedorId: e.proveedorA2 }))).toBe('cheques_anulados_documento_fk');
  });

  it('el cargo sirve para una sola decisión', async () => {
    const primera = await guardar(await reconocida());

    expect(await restriccion(reconocida({ documentoId: primera.documentoId }))).toBe(
      'cheques_anulados_documento_unico',
    );
  });

  it('el motivo lleva de 1 a 500 caracteres sin espacios al borde', async () => {
    expect(await restriccion(reconocida({ motivo: '' }))).toBe('cheques_anulados_motivo_valido');
    expect(await restriccion(reconocida({ motivo: ' x' }))).toBe('cheques_anulados_motivo_valido');
    expect(await restriccion(reconocida({ motivo: 'x'.repeat(501) }))).toBe('cheques_anulados_motivo_valido');
    await expect(reconocida({ motivo: 'x'.repeat(500) }).then(guardar)).resolves.toBeDefined();
  });
});

describe('decisión descartada y sus causas', () => {
  it('toda descartada lleva causa, y la causa es una de las cuatro', async () => {
    await expect(guardar(await descartada('no_se_debe'))).resolves.toBeDefined();
    expect(await restriccion(descartada(null))).toBe('cheques_anulados_causa_de_su_decision');
    expect(await restriccion(descartada('perdonada' as never))).toBe('cheques_anulados_causa_de_su_decision');
  });

  it('prescrita y no se debe no llevan naturaleza ni cargo', async () => {
    expect(await restriccion(descartada('prescrita', { naturaleza: 'proveedor' }))).toBe(
      'cheques_anulados_naturaleza_de_su_deuda',
    );
    expect(await restriccion(descartada('prescrita', { proveedorId: e.proveedorA }))).toBeUndefined();
  });

  it('pagada antes del corte pide proveedor y naturaleza', async () => {
    const valores = { proveedorId: e.proveedorA, naturaleza: 'acreedor_vario' as const };

    await expect(descartada('pagada_antes_del_corte', valores).then(guardar)).resolves.toBeDefined();
    expect(await restriccion(descartada('pagada_antes_del_corte', { naturaleza: 'proveedor' }))).toBe(
      'cheques_anulados_proveedor_de_su_deuda',
    );
    expect(await restriccion(descartada('pagada_antes_del_corte', { proveedorId: e.proveedorA }))).toBe(
      'cheques_anulados_naturaleza_de_su_deuda',
    );
  });

  it('una descartada no lleva cargo', async () => {
    const cargo = await crearCargo();

    expect(await restriccion(descartada('no_se_debe', { documentoId: cargo.id }))).toBe(
      'cheques_anulados_cargo_de_su_decision',
    );
  });
});

describe('ya pagada: el pago sustituto (P-3)', () => {
  it('por cuenta bancaria lleva el movimiento del pago', async () => {
    const pago = await nuevoMovimiento();
    const fila = await guardar(
      await descartada('ya_pagada', { medioDePago: 'cuenta_bancaria', movimientoDePagoId: pago }),
    );

    expect(fila.movimientoDePagoId).toBe(pago);
    expect(await restriccion(descartada('ya_pagada', { medioDePago: 'cuenta_bancaria' }))).toBe(
      'cheques_anulados_movimiento_del_pago',
    );
  });

  it('en efectivo lleva el módulo y el documento que pagó; sin documento falla', async () => {
    const efectivo = { medioDePago: 'efectivo' as const };

    await expect(
      descartada('ya_pagada', {
        ...efectivo,
        moduloDelPago: 'caja-chica',
        documentoDelPagoId: crypto.randomUUID(),
      }).then(guardar),
    ).resolves.toBeDefined();
    expect(await restriccion(descartada('ya_pagada', efectivo))).toBe('cheques_anulados_documento_del_pago');
    expect(await restriccion(descartada('ya_pagada', { ...efectivo, moduloDelPago: 'caja-chica' }))).toBe(
      'cheques_anulados_documento_del_pago',
    );
  });

  it('el medio va si y solo si la causa es ya pagada, y es uno de los dos', async () => {
    expect(await restriccion(descartada('ya_pagada'))).toBe('cheques_anulados_medio_de_su_causa');
    expect(
      await restriccion(
        descartada('no_se_debe', { medioDePago: 'cuenta_bancaria', movimientoDePagoId: await nuevoMovimiento() }),
      ),
    ).toBe('cheques_anulados_medio_de_su_causa');
    expect(await restriccion(descartada('ya_pagada', { medioDePago: 'trueque' as never }))).toBe(
      'cheques_anulados_medio_de_su_causa',
    );
  });

  it('el pago sustituto existe, no es el mismo cheque y no sirve para dos decisiones vigentes', async () => {
    const pago = await nuevoMovimiento();
    const sustituto = { medioDePago: 'cuenta_bancaria' as const, movimientoDePagoId: pago };
    await guardar(await descartada('ya_pagada', sustituto));

    expect(await restriccion(descartada('ya_pagada', sustituto))).toBe('cheques_anulados_pago_vigente_unico');
    expect(await restriccion(descartada('ya_pagada', { ...sustituto, movimientoDePagoId: crypto.randomUUID() }))).toBe(
      'cheques_anulados_pago_fk',
    );
    const mismo = await nuevoMovimiento();
    expect(
      await restriccion(descartada('ya_pagada', { ...sustituto, movimientoId: mismo, movimientoDePagoId: mismo })),
    ).toBe('cheques_anulados_movimiento_del_pago');
  });
});

describe('una decisión vigente por cheque, y deshacer deja historia', () => {
  it('un cheque tiene una decisión vigente; deshecha la primera, entra otra', async () => {
    const primera = await guardar(await descartada('no_se_debe'));

    expect(await restriccion(descartada('prescrita', { movimientoId: primera.movimientoId }))).toBe(
      'cheques_anulados_vigente_unico',
    );
    await enTransaccionSegura(contexto(), (tx) =>
      tx
        .update(chequesDeAperturaAnulados)
        .set({ estado: 'deshecha', deshechaEn: new Date(), deshechaPor: e.usuarioId, motivoDeDeshacer: 'Error' })
        .where(eq(chequesDeAperturaAnulados.id, primera.id)),
    );
    await expect(descartada('prescrita', { movimientoId: primera.movimientoId }).then(guardar)).resolves.toBeDefined();
  });

  it('deshecha lleva cuándo, quién y por qué; vigente no', async () => {
    const fila = await guardar(await descartada('no_se_debe'));
    const deshacer = (cambios: Partial<Decision>) =>
      errorDePostgres(
        enTransaccionSegura(contexto(), (tx) =>
          tx.update(chequesDeAperturaAnulados).set(cambios).where(eq(chequesDeAperturaAnulados.id, fila.id)),
        ),
      );

    expect((await deshacer({ estado: 'deshecha' }))?.constraint).toBe('cheques_anulados_deshecha_completa');
    expect((await deshacer({ estado: 'vigente', deshechaEn: new Date() }))?.constraint).toBe(
      'cheques_anulados_deshecha_completa',
    );
    expect((await deshacer({ estado: 'perdida' as never }))?.constraint).toBe('cheques_anulados_estado_valido');
  });

  it('las llaves hacia Bancos y el proveedor deben existir', async () => {
    expect(await restriccion(descartada('no_se_debe', { movimientoId: crypto.randomUUID() }))).toBe(
      'cheques_anulados_movimiento_fk',
    );
    expect(await restriccion(descartada('no_se_debe', { inversoId: crypto.randomUUID() }))).toBe(
      'cheques_anulados_inverso_fk',
    );
    expect(
      await restriccion(
        descartada('pagada_antes_del_corte', { proveedorId: crypto.randomUUID(), naturaleza: 'socio' }),
      ),
    ).toBe('cheques_anulados_proveedor_fk');
  });
});

describe('seguridad por empresa', () => {
  it('cada empresa ve solo sus decisiones y no puede escribir en otra', async () => {
    const propia = await guardar(await descartada('no_se_debe'));
    const otra = contextoDe(e, e.empresaA2, e.cuentaA);

    const vistas = await enTransaccionSegura(otra, (tx) => tx.select().from(chequesDeAperturaAnulados));
    expect(vistas.map((fila) => fila.id)).not.toContain(propia.id);
    const ajeno = { ...(await descartada('no_se_debe')), empresaId: e.empresaA1 };
    await expect(
      enTransaccionSegura(otra, (tx) => tx.insert(chequesDeAperturaAnulados).values(ajeno)),
    ).rejects.toThrow();
  });
});
