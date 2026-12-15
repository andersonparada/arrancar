/**
 * Calidades con precio distinto (el tabaco, §22.4) y producción esperada por coproducto al dividir un ciclo: las
 * calidades suman con el principal y no llevan producción esperada propia; al dividir, la de cada coproducto se reparte.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { crearArticuloDe, crearReferencias } from './cultivos.soporte.js';
import type { ReferenciasDeArticulo } from './inventarios.soporte.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  RUTA_DE_CICLOS,
  armarEscenarioDeSiembras,
  crearParcelaSembrable,
  cuerpoDeCiclo,
  type EscenarioDeSiembras,
} from './soporte/escenario-de-ciclos.js';
import { crearBodega, entrada } from './soporte/escenario-de-kardex.js';

const entorno = usarEntornoApi();
let escenario: EscenarioDeSiembras;
let propietario: ClienteApi;
let bodegaId = '';
let referencias: ReferenciasDeArticulo;
let primeraId = '';
let segundaId = '';
let frijolId = '';
let contador = 0;

const esperadasDe = (cicloId: string) => `${RUTA_DE_CICLOS}/${cicloId}/producciones-esperadas`;

/** Un ciclo de 4,000 m² con Q200.00 de insumos aplicados y Q300.00 de presupuesto. */
async function cicloDeTabaco(cambios: Record<string, unknown> = {}): Promise<{ cicloId: string; parcelaId: string }> {
  const parcelaId = await crearParcelaSembrable(escenario, { codigo: `CAL-${(contador += 1)}`, uso: 'cultivo_anual' });
  const creado = await propietario.post(
    RUTA_DE_CICLOS,
    cuerpoDeCiclo(escenario, parcelaId, {
      codigo: `CAL-C${contador}`,
      parcelas: [{ parcelaId, cantidad: '4000', unidad: 'm2' }],
      ...cambios,
    }),
  );
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  const cicloId = creado.cuerpo.id as string;
  const insumoId = await crearArticuloDe(escenario.cuenta, referencias, { tipoDeInventario: 'materia_prima' });
  await entrada(propietario, {
    bodegaId,
    fecha: '2026-03-01',
    renglones: [{ articuloId: insumoId, cantidad: '100', costoTotal: '200.00' }],
  });
  const rubro = await propietario.post('/api/cultivos/rubros', { nombre: `Rubro ${contador}`, orden: 1, activo: true });
  const aplicada = await propietario.post('/api/cultivos/aplicaciones', {
    cicloId,
    fecha: '2026-05-10',
    bodegaId,
    rubroId: rubro.cuerpo.id,
    renglones: [{ articuloId: insumoId, cantidad: '100' }],
  });
  expect(aplicada.estado, JSON.stringify(aplicada.cuerpo)).toBe(201);
  const presupuesto = await propietario.post(`${RUTA_DE_CICLOS}/${cicloId}/presupuesto`, {
    rubroId: rubro.cuerpo.id,
    concepto: 'Insumos',
    mes: '2026-06-01',
    monto: '300.00',
  });
  expect(presupuesto.estado, JSON.stringify(presupuesto.cuerpo)).toBe(201);
  return { cicloId, parcelaId };
}

const cosechar = (cicloId: string, renglones: Array<{ articuloId: string; cantidad: string }>) =>
  propietario.post('/api/cultivos/cosechas', {
    cicloId,
    fecha: '2026-09-15',
    bodegaId,
    renglones: renglones.map((renglon) => ({ ...renglon, metodoDeMedicion: 'bascula' })),
  });

beforeAll(async () => {
  escenario = await armarEscenarioDeSiembras(entorno, 'propietariocalidades');
  propietario = escenario.cuenta.propietario;
  referencias = await crearReferencias(propietario);
  bodegaId = await crearBodega(propietario);
  const articuloDeProducto = () =>
    crearArticuloDe(escenario.cuenta, referencias, { tipoDeInventario: 'producto_terminado', manejaLotes: true });
  [primeraId, segundaId, frijolId] = [
    await articuloDeProducto(),
    await articuloDeProducto(),
    await articuloDeProducto(),
  ];
  const productos = await propietario.put(`/api/cultivos/cultivos/${escenario.anualId}/productos`, {
    productos: [
      { articuloId: primeraId, papel: 'principal', precioDeReferencia: '100', cuentaEnProduccion: true },
      { articuloId: segundaId, papel: 'coproducto', precioDeReferencia: '50', cuentaEnProduccion: true },
      { articuloId: frijolId, papel: 'coproducto', precioDeReferencia: '200', cuentaEnProduccion: false },
    ],
  });
  expect(productos.estado, JSON.stringify(productos.cuerpo)).toBe(200);
});

describe('calidades con precio distinto por API', () => {
  it('suman con el principal: la primera y la segunda cuestan por kilo lo mismo y se reparten por valor relativo', async () => {
    const { cicloId } = await cicloDeTabaco({ produccionEsperada: '100' });
    await propietario.put(esperadasDe(cicloId), { producciones: [{ articuloId: frijolId, cantidad: '20' }] });

    const cosecha = await cosechar(cicloId, [
      { articuloId: primeraId, cantidad: '20' },
      { articuloId: segundaId, cantidad: '20' },
    ]);

    expect(cosecha.estado, JSON.stringify(cosecha.cuerpo)).toBe(201);
    expect(cosecha.cuerpo.avisos).toEqual([]);
    // 300.00 (saldo y presupuesto pendiente) entre 140 equivalentes esperados (100 kg de tabaco y 20 de frijol a doble
    // precio), por 40 kg de tabaco; la segunda no lleva producción esperada propia.
    expect(cosecha.cuerpo.costoTotal).toBe('85.71');
  });

  it('lo ya cosechado de las calidades baja lo que falta por cosechar en el siguiente corte', async () => {
    const { cicloId } = await cicloDeTabaco({ produccionEsperada: '100' });
    await propietario.put(esperadasDe(cicloId), { producciones: [{ articuloId: frijolId, cantidad: '20' }] });
    await cosechar(cicloId, [{ articuloId: segundaId, cantidad: '40' }]);

    const segundo = await cosechar(cicloId, [{ articuloId: primeraId, cantidad: '20' }]);

    expect(segundo.estado, JSON.stringify(segundo.cuerpo)).toBe(201);
    expect(segundo.cuerpo.avisos).toEqual([]);
    expect(Number(segundo.cuerpo.costoTotal)).toBeGreaterThan(0);
  });

  it('no admite la producción esperada de una calidad: va en la del ciclo', async () => {
    const { cicloId } = await cicloDeTabaco();

    const respuesta = await propietario.put(esperadasDe(cicloId), {
      producciones: [{ articuloId: segundaId, cantidad: '10' }],
    });

    expect(respuesta.estado).toBe(400);
    expect(respuesta.cuerpo.error.codigo).toBe('produccion_esperada_invalida');
  });
});

describe('dividir un ciclo con producción esperada por coproducto', () => {
  it('reparte la del coproducto en la proporción del área y el origen conserva el resto', async () => {
    const { cicloId, parcelaId } = await cicloDeTabaco({ produccionEsperada: '100' });
    await propietario.put(esperadasDe(cicloId), { producciones: [{ articuloId: frijolId, cantidad: '20' }] });

    const division = await propietario.post(`${RUTA_DE_CICLOS}/${cicloId}/dividir`, {
      fecha: '2026-07-01',
      codigo: `CAL-N${contador}`,
      nombre: 'Tabaco aparte',
      parcelas: [{ parcelaId, cantidad: '1000', unidad: 'm2' }],
      produccionEsperada: '25',
      produccionEsperadaDelOrigen: '75',
      copiarPresupuesto: false,
    });

    expect(division.estado, JSON.stringify(division.cuerpo)).toBe(201);
    const delOrigen = await propietario.get(esperadasDe(cicloId));
    const delNuevo = await propietario.get(esperadasDe(division.cuerpo.cicloNuevoId));
    expect(delOrigen.cuerpo[0]).toMatchObject({ articuloId: frijolId, cantidad: '15.0000' });
    expect(delNuevo.cuerpo[0]).toMatchObject({ articuloId: frijolId, cantidad: '5.0000' });
  });
});
