/**
 * Prueba de integración contra PostgreSQL (base de pruebas): aislamiento de los costos entre dos empresas de la misma
 * cuenta, llaves compuestas con la empresa y `check` de la base (diseño §5.4).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { grupoConexiones } from '../../../core/base-datos/conexion.js';
import type { ContextoEmpresa } from '../../../core/compartido/aplicacion/contexto-empresa.js';
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import { errorDePostgres, prepararEscenarioEnBd, type EscenarioEnBd } from '../../pruebas/escenario-en-bd.js';
import { activos } from './activos.tablas.js';
import { costos } from './costos.tablas.js';

let escenario: EscenarioEnBd;
let activoA1: string;
let activoA2: string;

const en = (empresaId: string): ContextoEmpresa => escenario.en(empresaId);
const enA1 = () => en(escenario.empresaA1);

const costo = (cambios: Partial<typeof costos.$inferInsert> = {}) =>
  ({
    empresaId: escenario.empresaA1,
    activoId: activoA1,
    origen: 'manual',
    claseDeCosto: 'importacion',
    fecha: '2026-11-05',
    monto: '2500.00',
    documentoDeSoporte: 'DUCA 26-0000123',
    ...cambios,
  }) satisfies typeof costos.$inferInsert;

const insertar = (valores: typeof costos.$inferInsert, contexto = enA1()) =>
  enTransaccionSegura(contexto, (tx) => tx.insert(costos).values(valores).returning());

const restriccion = (valores: typeof costos.$inferInsert) =>
  errorDePostgres(insertar(valores)).then((e) => e?.constraint);

async function crearActivo(empresaId: string, claseId: string): Promise<string> {
  const [fila] = await enTransaccionSegura(en(empresaId), (tx) =>
    tx
      .insert(activos)
      .values({
        empresaId,
        claseId,
        codigo: 'AF-0001',
        descripcion: 'Tractor',
        tipoDeRegistro: 'activo',
        origen: 'compra',
        estado: 'en_construccion',
        fechaDeAdquisicion: '2026-11-01',
      })
      .returning(),
  );
  return fila!.id;
}

beforeAll(async () => {
  escenario = await prepararEscenarioEnBd('costosaf');
  activoA1 = await crearActivo(escenario.empresaA1, escenario.claseA1);
  activoA2 = await crearActivo(escenario.empresaA2, escenario.claseA2);
});

afterAll(async () => {
  await grupoConexiones.end();
});

describe('costos: aislamiento entre dos empresas de la misma cuenta (solo por empresa, AF-P2 a)', () => {
  it('cada empresa ve solo sus costos y no puede escribir a nombre de otra', async () => {
    await insertar(costo());
    const visibles = (empresaId: string) => enTransaccionSegura(en(empresaId), (tx) => tx.select().from(costos));

    expect(await visibles(escenario.empresaA1)).toHaveLength(1);
    expect(await visibles(escenario.empresaA2)).toEqual([]);
    await expect(insertar(costo({ empresaId: escenario.empresaA2, activoId: activoA2 }), enA1())).rejects.toThrow();
  });

  it('no se cruza la llave compuesta: el costo de una empresa no cuelga del activo de otra', async () => {
    expect(await restriccion(costo({ activoId: activoA2 }))).toBe('costos_activo_fk');
  });
});

describe('costos: lo que la base garantiza', () => {
  it('la línea del libro y su documento van juntos y la línea debe existir en el libro', async () => {
    const sinDocumento = await restriccion(
      costo({ origen: 'linea_de_compra', lineaDeDocumentoId: crypto.randomUUID(), documentoDeSoporte: null }),
    );
    const inexistente = await restriccion(
      costo({
        origen: 'linea_de_compra',
        lineaDeDocumentoId: crypto.randomUUID(),
        documentoDeCompraId: crypto.randomUUID(),
        documentoDeSoporte: null,
      }),
    );
    const manualConLinea = await restriccion(costo({ lineaDeDocumentoId: crypto.randomUUID() }));

    expect(sinDocumento).toBe('costos_de_linea_completo');
    expect(inexistente).toBe('costos_linea_fk');
    expect(manualConLinea).toBe('costos_linea_y_documento');
  });

  it('el costo manual lleva su documento de soporte', async () => {
    expect(await restriccion(costo({ documentoDeSoporte: null }))).toBe('costos_manual_con_soporte');
  });

  it('el monto no es cero y solo la nota de crédito es negativa', async () => {
    expect(await restriccion(costo({ monto: '0.00' }))).toBe('costos_monto_con_signo');
    expect(await restriccion(costo({ monto: '-10.00' }))).toBe('costos_monto_con_signo');
    expect(await restriccion(costo({ monto: '10.00', claseDeCosto: 'nota_de_credito' }))).toBe(
      'costos_monto_con_signo',
    );
  });

  it('el costo de Inventarios admite monto negativo: la devolución de obra (U-7)', async () => {
    const devolucion = costo({
      origen: 'inventario',
      claseDeCosto: 'construccion',
      documentoDeSoporte: null,
      referenciaDeOrigen: crypto.randomUUID(),
      monto: '-10.00',
    });

    await expect(insertar(devolucion)).resolves.toBeTruthy();
  });

  it('fuera del libro fiscal lleva motivo y solo en costos manuales (V-8)', async () => {
    const sinMotivo = await restriccion(costo({ aplicaAlLibroFiscal: false }));
    const conMotivoDentro = await restriccion(costo({ motivoFueraDelLibroFiscal: 'Sin documento' }));
    const fueraDeUnaLinea = await restriccion(
      costo({
        origen: 'saldo_inicial',
        documentoDeSoporte: null,
        aplicaAlLibroFiscal: false,
        motivoFueraDelLibroFiscal: 'x',
      }),
    );

    expect(sinMotivo).toBe('costos_fuera_del_libro_fiscal');
    expect(conMotivoDentro).toBe('costos_fuera_del_libro_fiscal');
    expect(fueraDeUnaLinea).toBe('costos_fuera_del_libro_solo_manual');
    await expect(
      insertar(costo({ aplicaAlLibroFiscal: false, motivoFueraDelLibroFiscal: 'Desmantelamiento' })),
    ).resolves.toBeTruthy();
  });

  it('la clase de costo y el origen son de la lista', async () => {
    expect(await restriccion(costo({ claseDeCosto: 'revaluacion' as never }))).toBe('costos_clase_de_costo');
    expect(await restriccion(costo({ origen: 'revaluacion' as never }))).toBe('costos_origen');
  });

  it('un costo de Inventarios lleva el documento de referencia y solo él (INV-AF)', async () => {
    const sinReferencia = costo({ origen: 'inventario', claseDeCosto: 'construccion', documentoDeSoporte: null });
    const referenciaAjena = costo({ referenciaDeOrigen: crypto.randomUUID() });
    const completo = costo({
      origen: 'inventario',
      claseDeCosto: 'construccion',
      documentoDeSoporte: null,
      referenciaDeOrigen: crypto.randomUUID(),
    });

    expect(await restriccion(sinReferencia)).toBe('costos_de_inventario_completo');
    expect(await restriccion(referenciaAjena)).toBe('costos_de_inventario_completo');
    await expect(insertar(completo)).resolves.toBeTruthy();
  });

  it('un costo de división lleva su división y sus clases propias; las clases de división no van en otros costos (AFI-5)', async () => {
    const sinDivision = costo({ origen: 'division', claseDeCosto: 'division_recibida', documentoDeSoporte: null });
    const claseAjena = costo({ claseDeCosto: 'division_recibida' });
    const conDivisionAjena = costo({ divisionId: crypto.randomUUID() });

    expect(await restriccion(sinDivision)).toBe('costos_de_division_completo');
    expect(await restriccion(claseAjena)).toBe('costos_clase_de_division');
    expect(await restriccion(conDivisionAjena)).toBe('costos_de_division_completo');
  });

  it('lo cedido en una división es negativo y lo recibido, positivo', async () => {
    const cedidoPositivo = costo({
      origen: 'division',
      claseDeCosto: 'division_cedida',
      divisionId: crypto.randomUUID(),
    });

    expect(await restriccion(cedidoPositivo)).toBe('costos_monto_con_signo');
  });

  it('la anulación va completa: estado, quién, cuándo y por qué', async () => {
    const incompleta = await restriccion(costo({ estado: 'anulado' }));
    const completa = await insertar(
      costo({ estado: 'anulado', anuladoEn: new Date(), anuladoPor: escenario.usuarioId, motivoDeAnulacion: 'Error' }),
    );

    expect(incompleta).toBe('costos_anulacion_completa');
    expect(completa).toHaveLength(1);
  });

  it('un activo tiene un solo costo vigente de saldo inicial', async () => {
    const saldo = costo({ origen: 'saldo_inicial', documentoDeSoporte: null, claseDeCosto: 'adquisicion' });
    await insertar(saldo);

    expect(await restriccion(saldo)).toBe('costos_saldo_inicial_unico');
  });

  it('los textos no pasan de su largo', async () => {
    expect(await restriccion(costo({ documentoDeSoporte: 'x'.repeat(151) }))).toBe('costos_textos_largos');
    expect(await restriccion(costo({ descripcion: ' ' }))).toBe('costos_textos_largos');
  });
});
