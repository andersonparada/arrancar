/**
 * CT-ORI-e: el exceso de una nota de crédito (V-6) se mide contra cero, rebaja la depreciación acumulada contable del
 * auxiliar igual que en el mayor y se devuelve al anular la nota.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { cerrarMeses, diferencias, exigir } from './soporte/escenario-de-apertura-de-activos.js';
import { saldosDeLaClase } from './soporte/escenario-de-apertura-de-activos.js';
import { baja, DATOS_DE_VENTA, venta } from './soporte/escenario-de-bajas-de-activos.js';
import { ACTIVOS } from './soporte/escenario-de-divisiones.js';
import { instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import {
  activoFacturado,
  anular,
  aplicarNota,
  cifrasAl,
  empresaConNotas,
  enElDia,
  MEJORAS,
  notaGuardada,
  partidasDeLaMejora,
  type ActivoConFactura,
  type EmpresaConNotas,
} from './soporte/escenario-de-notas-con-exceso.js';

const entorno = usarEntornoApi();
let e: EmpresaConNotas;
type Nombre = 'base' | 'sustituido' | 'doble' | 'baja' | 'venta' | 'grupo' | 'suma' | 'corte';
const activos = {} as Record<Nombre, ActivoConFactura>;
const notas = {} as Record<'base' | 'segunda' | 'primera', { id: string; excesoContable: string }>;
let marzoAntes: unknown;

const NOTA = { costo: '11500.00', fecha: '2026-04-10' };

const sumar = (activoId: string, fecha: string) =>
  enElDia(fecha, () =>
    e.cuenta.propietario.post(MEJORAS, {
      ...{ activoId, clase: 'mejora', fecha, descripcion: 'Ampliación', lineas: [] },
      costosManuales: [
        {
          contrapartida: 'compra_sin_factura',
          claseDeCosto: 'otro',
          monto: '900.00',
          documentoDeSoporte: 'Factura 55',
        },
      ],
    }),
  );

const sacar = (cuerpo: Record<string, unknown>) =>
  enElDia('2026-04-20', () => e.cuenta.propietario.post('/api/activos-fijos/bajas', cuerpo));

/** Las notas de abril, con abril todavía abierto. */
async function registrarLasNotas(): Promise<void> {
  marzoAntes = await cifrasAl(e, activos.corte.activoId, '2026-03-01');
  notas.base = await notaGuardada(e, activos.base, NOTA);
  await notaGuardada(e, activos.corte, { ...NOTA, fechaDelDocumento: '2026-02-15' });
  for (const nombre of ['sustituido', 'baja', 'venta', 'grupo'] as const) await notaGuardada(e, activos[nombre], NOTA);
  notas.primera = await notaGuardada(e, activos.doble, NOTA);
  notas.segunda = await notaGuardada(e, activos.doble, { costo: '200.00', fecha: '2026-04-15' });
}

beforeAll(async () => {
  instalarDestinoFalso();
  e = await empresaConNotas(entorno, { usuario: 'notasconexceso' });
  for (const nombre of ['base', 'sustituido', 'doble', 'baja', 'venta', 'suma', 'corte'] as const)
    activos[nombre] = await activoFacturado(e, '2026-01-01');
  activos.grupo = await activoFacturado(e, '2026-01-01', { cantidad: 4 });
  await enElDia('2026-04-01', () => cerrarMeses(e, '2026-01-01', '2026-02-01', '2026-03-01'));
  await registrarLasNotas();
});

afterAll(() => vi.restoreAllMocks());

describe('antes de cerrar abril', () => {
  it('la nota deja su exceso en la partida contra otros ingresos, y la cuadratura coincide', async () => {
    expect(notas.base.excesoContable).toBe('2500.00');
    expect(await partidasDeLaMejora(e, notas.base.id)).toEqual([
      { fecha: '2026-04-10', cuenta: 'Mobiliario', monto: -1_150_000 },
      { fecha: '2026-04-10', cuenta: 'Otros ingresos', monto: -250_000 },
      { fecha: '2026-04-10', cuenta: 'Depreciación acumulada', monto: 250_000 },
      { fecha: '2026-04-10', cuenta: 'Puente de compras', monto: 1_150_000 },
    ]);
    expect(await diferencias(e, '2026-04-10')).toEqual([]);
  });

  it('una nota fechada antes de una mejora que suma se rechaza; anular la mejora no lleva partida de exceso', async () => {
    const mejora = await sumar(activos.suma.activoId, '2026-04-12');
    exigir(mejora, 201);

    const rechazada = await aplicarNota(e, activos.suma, NOTA);

    expect(rechazada.cuerpo.error).toMatchObject({
      codigo: 'nota_anterior_a_una_mejora',
      mensaje:
        'El activo tiene una mejora del 12/04/2026. Aplique la nota de crédito al activo con esa fecha o una ' +
        'posterior. La fecha del documento no cambia.',
    });
    exigir(await anular(e, mejora.cuerpo.id, '2026-04-13'));
    const partidas = await partidasDeLaMejora(e, mejora.cuerpo.id);
    expect(partidas.filter((linea) => linea.cuenta === 'Otros ingresos')).toEqual([]);
  });

  it('darlo de baja no deja pérdida y venderlo gana el precio', async () => {
    const dado = await sacar(baja(activos.baja.activoId, { fecha: '2026-04-20' }));
    const datos = venta(activos.venta.activoId, { fecha: '2026-04-20' });
    const vendido = await sacar({ ...datos, venta: { ...DATOS_DE_VENTA, precio: '300.00', iva: '36.00' } });

    exigir(dado, 201);
    exigir(vendido, 201);
    expect(dado.cuerpo).toMatchObject({ valorEnLibros: '0.00' });
    expect(vendido.cuerpo).toMatchObject({ valorEnLibros: '0.00', resultadoContable: '300.00' });
    expect(await diferencias(e, '2026-04-20')).toEqual([]);
  });

  it('dividirlo reparte el costo y la acumulada aunque la fiscal pase del costo fiscal', async () => {
    const division = { cantidad: 2, fecha: '2026-04-20', motivo: 'Entrega parcial' };
    const ruta = `${ACTIVOS}/${activos.grupo.activoId}/dividir`;

    exigir(await enElDia('2026-04-20', () => e.cuenta.propietario.post(ruta, division)), 201);

    const [fila] = await comoPropietario<{ costo: string; acumulada: string; fiscal: string }>(
      `select costo_separado::text as costo, acumulada_contable_separada::text as acumulada,
              acumulada_fiscal_separada::text as fiscal
         from activos_fijos.divisiones where activo_origen_id = $1`,
      [activos.grupo.activoId],
    );
    expect(fila).toEqual({ costo: '250.00', acumulada: '250.00', fiscal: '300.00' });
  });
});

describe('con abril cerrado', () => {
  beforeAll(async () => {
    exigir(await sumar(activos.sustituido.activoId, '2026-04-20'), 201);
    await enElDia('2026-05-01', () => cerrarMeses(e, '2026-04-01'));
  });

  it('el activo queda sin valor en libros, nunca negativo, y la cuadratura coincide', async () => {
    expect(await cifrasAl(e, activos.base.activoId, '2026-04-01')).toEqual({
      costo: '500.00',
      acumulada: '500.00',
      valorEnLibros: '0.00',
    });
    expect(await diferencias(e, '2026-04-30')).toEqual([]);
  });

  it('una factura de febrero aplicada como nota en abril no cambia marzo', async () => {
    expect(await cifrasAl(e, activos.corte.activoId, '2026-03-01')).toEqual(marzoAntes);
  });

  it('el exceso sigue contando si otro cambio del mes sustituye su tramo', async () => {
    // Acumulada de Q500.00 más la cuota de abril de Q100.00 sobre los Q900.00 nuevos.
    expect(await cifrasAl(e, activos.sustituido.activoId, '2026-04-01')).toEqual({
      costo: '1400.00',
      acumulada: '600.00',
      valorEnLibros: '800.00',
    });
  });

  it('el reporte de movimientos dice el exceso de la nota y nada en la mejora que suma', async () => {
    const periodo = 'desde=2026-04-01&hasta=2026-04-30&tipo=mejora';
    const respuesta = await e.cuenta.propietario.get(`/api/activos-fijos/reportes/movimientos-del-periodo?${periodo}`);
    exigir(respuesta);
    const filas = respuesta.cuerpo.filas as Array<{ activoId: string; detalle: string }>;
    const detalles = filas.filter((f) => f.activoId === activos.sustituido.activoId).map((f) => f.detalle);

    expect(detalles.sort()).toEqual([
      'Ampliación',
      'Rebaja del proveedor (exceso sobre el valor en libros: Q 2500.00)',
    ]);
  });

  it('la segunda nota solo lleva su propio exceso y se anulan de la última a la primera', async () => {
    expect(notas.segunda.excesoContable).toBe('200.00');
    expect(await cifrasAl(e, activos.doble.activoId, '2026-04-01')).toMatchObject({
      costo: '300.00',
      acumulada: '300.00',
    });
    exigir(await anular(e, notas.segunda.id, '2026-05-05'));
    exigir(await anular(e, notas.primera.id, '2026-05-05'));
    expect(await cifrasAl(e, activos.doble.activoId, '2026-04-01')).toMatchObject({
      costo: '12000.00',
      acumulada: '3000.00',
    });
  });

  it('al anularla vuelven el costo y la acumulada, y la auditoría guarda el exceso', async () => {
    exigir(await anular(e, notas.base.id, '2026-05-05'));

    expect(await cifrasAl(e, activos.base.activoId, '2026-04-01')).toEqual({
      costo: '12000.00',
      acumulada: '3000.00',
      valorEnLibros: '9000.00',
    });
    const [rastro] = await comoPropietario<{ exceso: string }>(
      "select anterior->>'excesoContable' as exceso from core.auditoria where registro_id = $1 and accion = 'anular'",
      [notas.base.id],
    );
    expect(rastro!.exceso).toBe('2500.00');
    const lineas = (await partidasDeLaMejora(e, notas.base.id)).filter((linea) => linea.fecha === '2026-05-05');
    expect(lineas).toEqual([
      { fecha: '2026-05-05', cuenta: 'Depreciación acumulada', monto: -250_000 },
      { fecha: '2026-05-05', cuenta: 'Otros ingresos', monto: 250_000 },
    ]);
  });
});

describe('una nota anulada después del corte, con abril abierto', () => {
  it('la cuadratura coincide antes y desde el día de la anulación', async () => {
    const sola = await empresaConNotas(entorno, { usuario: 'notaanuladaluego' });
    const activo = await activoFacturado(sola, '2026-01-01');
    await enElDia('2026-04-01', () => cerrarMeses(sola, '2026-01-01', '2026-02-01', '2026-03-01'));
    const nota = await notaGuardada(sola, activo, NOTA);

    exigir(await anular(sola, nota.id, '2026-05-05'));

    expect(await diferencias(sola, '2026-05-04')).toEqual([]);
    expect(await saldosDeLaClase(sola, '2026-05-04')).toEqual({ costo: 50_000, acumulada: 50_000 });
    expect(await diferencias(sola, '2026-05-05')).toEqual([]);
    expect(await saldosDeLaClase(sola, '2026-05-05')).toEqual({ costo: 1_200_000, acumulada: 300_000 });
  });
});

describe('las reglas de la base', () => {
  it('no admite dos tramos de un libro para una mejora ni un exceso contable en otra causa', async () => {
    const copia = comoPropietario(
      `insert into activos_fijos.tramos
         select (jsonb_populate_record(t, jsonb_build_object('id', gen_random_uuid(), 'vigente', false))).*
           from activos_fijos.tramos t where t.mejora_id is not null limit 1`,
      [],
    );
    await expect(copia).rejects.toThrow('tramos_mejora_libro_unico');
    const exceso = comoPropietario(
      `update activos_fijos.tramos set exceso_de_nota_de_credito = 1
        where id = (select id from activos_fijos.tramos where libro = 'contable' and causa = 'inicio_de_uso' limit 1)`,
      [],
    );
    await expect(exceso).rejects.toThrow('tramos_exceso_contable');
  });
});
