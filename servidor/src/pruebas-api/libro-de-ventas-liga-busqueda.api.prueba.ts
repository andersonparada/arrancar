/**
 * VCJ-9: la búsqueda con muchas ventas de mostrador de otra caja, el reenvío de un «sí» ya guardado y las filas de la
 * bandeja de la SAT que cuentan como intentos sin guardar.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  filaDeEmitidos,
  listarEmitidos,
  registrarEmitidos,
  RUTA_DTE_EMITIDOS,
  subirEmitidos,
  xlsDeEmitidos,
} from './soporte/escenario-de-bandeja-de-ventas.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { RUTA_DOCUMENTOS_DE_VENTA as LIBRO } from './soporte/escenario-de-ventas.js';
import { prepararConFactura, type EscenarioConFactura } from './ventas-con-factura.soporte.js';
import { conceptoDelMaiz, facturaDeUnQuintal, PERMISO_TRANSCRIBIR, unQuintal } from './ventas-ligadas.soporte.js';
import { abrirTurno } from './ventas-vcj8.soporte.js';
import { CAJAS, P, VENTAS } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioConFactura;
let conceptoId: string;

beforeAll(async () => {
  e = await prepararConFactura(entorno, 'ligabusqueda');
  conceptoId = await conceptoDelMaiz(e);
});

/** Copia la venta por la base en otra caja, con números mayores: por la API serían cien ventas una por una. */
async function copiarEnOtraCaja(
  ventaId: string,
  destino: { cajaId: string; turnoId: string },
  cuantas: number,
): Promise<void> {
  const [{ columnas }] = (await comoPropietario<{ columnas: string }>(
    `select string_agg(quote_ident(column_name), ', ') as columnas from information_schema.columns
      where table_schema = 'cuentas_por_cobrar' and table_name = 'ventas' and is_generated = 'NEVER'`,
    [],
  )) as [{ columnas: string }];
  await comoPropietario(
    `insert into cuentas_por_cobrar.ventas (${columnas})
     select ${columnas.replaceAll(/([^, ]+)/g, 'copia.$1')} from cuentas_por_cobrar.ventas v
     cross join generate_series(1, $4::int) n
     cross join lateral jsonb_populate_record(v, jsonb_build_object(
       'id', gen_random_uuid(), 'caja_id', $2::uuid, 'turno_id', $3::uuid, 'numero', v.numero + 1000 + n,
       'numero_impreso', 'CV-' || lpad((v.numero + 1000 + n)::text, 6, '0'), 'clave_de_idempotencia', gen_random_uuid())) copia
     where v.id = $1`,
    [ventaId, destino.cajaId, destino.turnoId, cuantas],
  );
}

async function darPermiso(cliente: ClienteApi, permiso: string): Promise<void> {
  const { id } = (await cliente.get('/api/sesion')).cuerpo.usuario;
  await comoPropietario(
    `insert into core.rol_permisos (rol_id, permiso)
     select rol_id, $2 from core.usuario_roles where usuario_id = $1`,
    [id, permiso],
  );
}

describe('con más de 101 ventas de mostrador de otra caja', () => {
  it('quien no ve esa caja sigue hallando las suyas; quien la ve recibe hasta cien y sabe que hay más', async () => {
    const propia = await unQuintal(e, { clienteId: null });
    // Sofía se queda en la caja de la venta, con permiso para transcribir; las copias van a una caja que no ve.
    const otra = await e.dueno.post(CAJAS, { nombre: 'Caja dos', localidadId: null, bodegaId: null, activa: true });
    expect(otra.estado, JSON.stringify(otra.cuerpo)).toBe(201);
    await darPermiso(e.sinTranscribir, PERMISO_TRANSCRIBIR);
    const turnoId = await abrirTurno(e, '0.00', otra.cuerpo.id);
    await copiarEnOtraCaja(propia.id, { cajaId: otra.cuerpo.id, turnoId }, 105);

    const suyas = await e.sinTranscribir.get(`${VENTAS}/por-ligar?fecha=${HOY}`);
    const todas = await e.dueno.get(`/api/${P}/ventas/por-ligar?fecha=${HOY}`);

    expect(suyas.estado, JSON.stringify(suyas.cuerpo)).toBe(200);
    expect(suyas.cuerpo.ventas.map(({ ventaId }: { ventaId: string }) => ventaId)).toEqual([propia.id]);
    expect(todas.cuerpo.ventas).toHaveLength(100);
    expect(todas.cuerpo.mas).toBeGreaterThan(0);
    await comoPropietario('delete from cuentas_por_cobrar.ventas where caja_id = $1', [otra.cuerpo.id]);
  });
});

describe('reenviar en el Libro un «sí» ya guardado', () => {
  it('dice que ese documento ya está registrado; con otro número, que la venta ya está ligada', async () => {
    const venta = await unQuintal(e);
    const pedido = facturaDeUnQuintal(e, conceptoId, { ventasAnotadas: [venta.id] });

    const primera = await e.dueno.post(LIBRO, pedido);
    const otraVez = await e.dueno.post(LIBRO, pedido);
    const distinta = await e.dueno.post(LIBRO, facturaDeUnQuintal(e, conceptoId, { ventasAnotadas: [venta.id] }));

    expect(primera.estado, JSON.stringify(primera.cuerpo)).toBe(201);
    expect(otraVez.cuerpo.error.codigo, JSON.stringify(otraVez.cuerpo)).toBe('documento_repetido');
    expect(distinta.cuerpo.error.mensaje).toContain('ya está ligada');
  });
});

describe('las filas de la bandeja que responden con la pregunta', () => {
  it('suman al mismo contador que el formulario', async () => {
    await unQuintal(e);
    const filas = Array.from({ length: 31 }, () =>
      filaDeEmitidos({ 'Gran Total (Moneda Original)': '112', 'IVA (monto de este impuesto)': '12' }),
    );
    const subida = await subirEmitidos(e.dueno, xlsDeEmitidos(filas));
    expect(subida.estado, JSON.stringify(subida.cuerpo)).toBe(200);
    const ids = (await listarEmitidos(e.dueno, `?loteId=${subida.cuerpo.lote.id}`)).map(({ id }) => id as string);
    await e.dueno.post(`${RUTA_DTE_EMITIDOS}/completar`, {
      ids,
      cambios: { clienteId: e.clienteId, conceptoDeIngresoId: conceptoId, destino: 'ninguno' },
    });

    const registro = await registrarEmitidos(e.dueno, ids);
    const enElFormulario = await e.dueno.post(LIBRO, facturaDeUnQuintal(e, conceptoId));
    const otraTanda = await registrarEmitidos(e.dueno, ids.slice(0, 1));

    const codigos = registro.cuerpo.resultados.map((uno: { error?: { codigo: string } }) => uno.error?.codigo);
    // Las pruebas de arriba ya gastaron algunos intentos del minuto: ni una fila más de las 30 llega a preguntar.
    const preguntas = codigos.filter((codigo: string) => codigo === 'factura_de_venta_anotada').length;
    expect(preguntas, JSON.stringify(codigos)).toBeGreaterThanOrEqual(25);
    expect(preguntas).toBeLessThan(31);
    expect(codigos.slice(preguntas)).toEqual(Array(31 - preguntas).fill('demasiados_registros_de_facturas'));
    expect([enElFormulario.estado, otraTanda.estado]).toEqual([429, 429]);
    expect(enElFormulario.cuerpo.error.codigo).toBe('demasiados_registros_de_facturas');
  });
});
