/**
 * Lo que la base garantiza aunque se escriba sin pasar por el dominio (INV-9): los checks de las salidas especiales y de
 * los documentos de ajuste, los de `ajustes` y `lineas_de_ajuste`, y la función que da las entradas de un artículo.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { entrada, prepararKardex, type EscenarioDeKardex } from './soporte/escenario-de-kardex.js';

const entorno = usarEntornoApi();
let e: EscenarioDeKardex;
let ajusteId: string;
let numero = 9000;

const rechaza = (promesa: Promise<unknown>, restriccion: string) => expect(promesa).rejects.toThrow(restriccion);

/** Inserta un documento a mano para probar los checks de la base. */
const insertarDocumento = (clase: string, columnas: Record<string, string | null>) => {
  const todas = { clase, numero: String(++numero), fecha: '2026-07-20', bodega_id: e.bodegaId, ...columnas };
  const nombres = Object.keys(todas);
  return comoPropietario(
    `insert into inventarios.documentos (empresa_id, ${nombres.join(', ')})
     values ($1, ${nombres.map((_, i) => `$${i + 2}`).join(', ')})`,
    [e.cuenta.empresaId, ...Object.values(todas)],
  );
};

const insertarAjuste = (columnas: Record<string, string | null> = {}) => {
  const todas = { numero: String(++numero), fecha: '2026-07-20', bodega_id: e.bodegaId, ...columnas };
  const nombres = Object.keys(todas);
  return comoPropietario<{ id: string }>(
    `insert into inventarios.ajustes (empresa_id, ${nombres.join(', ')})
     values ($1, ${nombres.map((_, i) => `$${i + 2}`).join(', ')}) returning id`,
    [e.cuenta.empresaId, ...Object.values(todas)],
  );
};

const insertarLinea = (columnas: Record<string, string | null>) => {
  const todas = { ajuste_id: ajusteId, orden: '1', articulo_id: e.articuloId, ...columnas };
  const nombres = Object.keys(todas);
  return comoPropietario(
    `insert into inventarios.lineas_de_ajuste (empresa_id, ${nombres.join(', ')})
     values ($1, ${nombres.map((_, i) => `$${i + 2}`).join(', ')})`,
    [e.cuenta.empresaId, ...Object.values(todas)],
  );
};

beforeAll(async () => {
  e = await prepararKardex(entorno, 'ajustestablas');
  await entrada(e.cuenta.propietario, {
    bodegaId: e.bodegaId,
    fecha: '2026-07-01',
    renglones: [{ articuloId: e.articuloId, cantidad: '10', costoTotal: '20.00' }],
  });
  ajusteId = (await insertarAjuste())[0]!.id;
});

describe('documentos de salida especial y de ajuste', () => {
  it('la salida especial lleva una de sus tres causas y su soporte', async () => {
    await rechaza(insertarDocumento('salida_especial', { soporte: 'X' }), 'documentos_causa_segun_clase');
    await rechaza(
      insertarDocumento('salida_especial', { soporte: 'X', causa: 'otra' }),
      'documentos_causa_valida_para_la_clase',
    );
    await rechaza(insertarDocumento('salida_especial', { causa: 'donacion' }), 'documentos_soporte_obligatorio');
    await insertarDocumento('salida_especial', { causa: 'muestra', soporte: 'Muestra a un cliente' });
  });

  it('las causas de una entrada manual no sirven para una salida especial ni al revés', async () => {
    await rechaza(
      insertarDocumento('entrada_manual', { causa: 'donacion', soporte: 'X' }),
      'documentos_causa_valida_para_la_clase',
    );
    await rechaza(insertarDocumento('salida_por_consumo', { causa: 'donacion' }), 'documentos_causa_segun_clase');
  });

  it('la FEL solo existe en la salida especial y el número no pasa de 60 caracteres', async () => {
    await rechaza(
      insertarDocumento('entrada_manual', { causa: 'otra', soporte: 'X', numero_fel: '1' }),
      'documentos_fel_de_salida_especial',
    );
    await rechaza(
      insertarDocumento('salida_especial', { causa: 'donacion', soporte: 'X', numero_fel: 'x'.repeat(61) }),
      'documentos_numero_fel_largo',
    );
  });

  it('el documento de un ajuste lleva su ajuste, y un ajuste tiene un solo documento', async () => {
    await rechaza(insertarDocumento('ajuste', {}), 'documentos_ajuste_segun_clase');
    await rechaza(
      insertarDocumento('entrada_manual', { causa: 'otra', soporte: 'X', ajuste_id: ajusteId }),
      'documentos_ajuste_segun_clase',
    );
    await insertarDocumento('ajuste', { ajuste_id: ajusteId });
    await rechaza(insertarDocumento('ajuste', { ajuste_id: ajusteId }), 'documentos_ajuste_unico');
  });
});

describe('ajustes', () => {
  it('el estado es uno de los cuatro y cada estado trae sus datos completos', async () => {
    await rechaza(insertarAjuste({ estado: 'perdido' }), 'ajustes_estado');
    await rechaza(insertarAjuste({ estado: 'aprobado' }), 'ajustes_aprobacion_completa');
    await rechaza(insertarAjuste({ estado: 'rechazado' }), 'ajustes_rechazo_completo');
    await rechaza(insertarAjuste({ estado: 'anulado' }), 'ajustes_anulacion_completa');
    await rechaza(insertarAjuste({ motivo_de_rechazo: ' ' }), 'ajustes_motivo_de_rechazo_largo');
  });

  it('el número es único por empresa', async () => {
    await rechaza(insertarAjuste({ numero: '9001' }), 'ajustes_numero_unico');
  });
});

describe('líneas de ajuste', () => {
  it('la cantidad no es cero y su signo va con la causa', async () => {
    await rechaza(insertarLinea({ cantidad: '0', causa: 'sobrante' }), 'lineas_de_ajuste_cantidad');
    await rechaza(insertarLinea({ cantidad: '-1', causa: 'sobrante' }), 'lineas_de_ajuste_signo_segun_causa');
    await rechaza(insertarLinea({ cantidad: '1', causa: 'robo_o_hurto' }), 'lineas_de_ajuste_signo_segun_causa');
    await rechaza(insertarLinea({ cantidad: '-1', causa: 'inventada' }), 'lineas_de_ajuste_causa');
    // La merma normal es un faltante: nunca entra mercadería con ella.
    await rechaza(insertarLinea({ cantidad: '1', causa: 'merma_normal' }), 'lineas_de_ajuste_signo_segun_causa');
  });

  it('el error de registro lleva la salida que corrige y solo él', async () => {
    await rechaza(insertarLinea({ cantidad: '1', causa: 'error_de_registro' }), 'lineas_de_ajuste_origen_segun_causa');
    const [movimiento] = await comoPropietario<{ id: string }>(
      'select id from inventarios.movimientos where empresa_id = $1 limit 1',
      [e.cuenta.empresaId],
    );
    await rechaza(
      insertarLinea({ cantidad: '1', causa: 'sobrante', movimiento_de_origen_id: movimiento!.id }),
      'lineas_de_ajuste_origen_segun_causa',
    );
    await insertarLinea({ cantidad: '1', causa: 'error_de_registro', movimiento_de_origen_id: movimiento!.id });
  });

  it('el orden es único por ajuste y el costo no es negativo', async () => {
    await rechaza(insertarLinea({ cantidad: '1', causa: 'sobrante', orden: '1' }), 'lineas_de_ajuste_orden_unico');
    await rechaza(
      insertarLinea({ cantidad: '1', causa: 'sobrante', orden: '2', costo_total: '-1' }),
      'lineas_de_ajuste_costo',
    );
  });
});

describe('entradas_del_articulo', () => {
  it('es solo para la aplicación y, sin empresa activa, no da nada', async () => {
    const privilegios = await comoPropietario<{ publico: boolean; aplicacion: boolean }>(
      `select has_function_privilege('public', 'inventarios.entradas_del_articulo(uuid)', 'execute') as publico,
              has_function_privilege('arrancar_app', 'inventarios.entradas_del_articulo(uuid)', 'execute') as aplicacion`,
      [],
    );
    const sinContexto = await comoPropietario('select * from inventarios.entradas_del_articulo($1::uuid)', [
      e.articuloId,
    ]);

    expect(privilegios).toEqual([{ publico: false, aplicacion: true }]);
    expect(sinContexto).toEqual([]);
  });
});

describe('lo que reemplaza la salida de una venta anulada (VCJ-4j)', () => {
  const origen = {
    modulo_de_origen: 'cuentas-por-cobrar',
    documento_de_origen_id: '6f1e2b0a-1111-4222-8333-944455566677',
  };
  const especial = { causa: 'donacion', soporte: 'Acta' };

  it('un documento con origen dice qué salida reemplaza, y uno solo por origen', async () => {
    await rechaza(
      insertarDocumento('salida_especial', { ...especial, ...origen }),
      'documentos_reclasificacion_ligada',
    );
    const [relacionado] = await comoPropietario<{ id: string }>(
      `select id from inventarios.documentos where empresa_id = $1 limit 1`,
      [e.cuenta.empresaId],
    );
    const ligado = { ...especial, ...origen, documento_relacionado_id: relacionado!.id };
    await insertarDocumento('salida_especial', ligado);
    const otroAjuste = (await insertarAjuste())[0]!.id;
    await rechaza(
      insertarDocumento('ajuste', { ...origen, documento_relacionado_id: relacionado!.id, ajuste_id: otroAjuste }),
      'documentos_reclasificacion_unica',
    );
  });

  it('un ajuste de una venta anulada nunca queda por aprobar', async () => {
    await rechaza(insertarAjuste({ origen: 'venta_anulada' }), 'ajustes_venta_anulada_aprobado');
  });
});
