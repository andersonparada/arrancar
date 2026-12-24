import { beforeAll, describe, expect, it } from 'vitest';
import { auditoriaDe, crearArticuloDe, crearReferencias } from './cultivos.soporte.js';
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
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { esperarNoOpera, soporteEn } from './soporte/soporte-no-opera.js';

const entorno = usarEntornoApi();
const TIPO_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
let escenario: EscenarioDeSiembras;
let propietario: ClienteApi;
let bodegaId = '';
let referencias: ReferenciasDeArticulo;
let maizId = '';
let frijolId = '';
let contador = 0;

const esperadasDe = (cicloId: string) => `${RUTA_DE_CICLOS}/${cicloId}/producciones-esperadas`;

/** Un ciclo con Q200.00 de insumos aplicados, listo para cosechar la milpa. */
async function cicloDeMilpa(cambios: Record<string, unknown> = {}): Promise<string> {
  const parcelaId = await crearParcelaSembrable(escenario, { codigo: `PE-${(contador += 1)}`, uso: 'cultivo_anual' });
  const creado = await propietario.post(
    RUTA_DE_CICLOS,
    cuerpoDeCiclo(escenario, parcelaId, { codigo: `ESP-${contador}`, ...cambios }),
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
  return cicloId;
}

const cosecharFrijol = (cicloId: string, cantidad = '2') =>
  propietario.post('/api/cultivos/cosechas', {
    cicloId,
    fecha: '2026-09-15',
    bodegaId,
    renglones: [{ articuloId: frijolId, cantidad, metodoDeMedicion: 'bascula' }],
  });

beforeAll(async () => {
  escenario = await armarEscenarioDeSiembras(entorno, 'propietarioesperadas');
  propietario = escenario.cuenta.propietario;
  referencias = await crearReferencias(propietario);
  bodegaId = await crearBodega(propietario);
  const articuloDeProducto = () =>
    crearArticuloDe(escenario.cuenta, referencias, { tipoDeInventario: 'producto_terminado', manejaLotes: true });
  maizId = await articuloDeProducto();
  frijolId = await articuloDeProducto();
  const productos = await propietario.put(`/api/cultivos/cultivos/${escenario.anualId}/productos`, {
    productos: [
      { articuloId: maizId, papel: 'principal', precioDeReferencia: '200', cuentaEnProduccion: true },
      { articuloId: frijolId, papel: 'coproducto', precioDeReferencia: '600', cuentaEnProduccion: false },
    ],
  });
  expect(productos.estado, JSON.stringify(productos.cuerpo)).toBe(200);
});

describe('producción esperada por coproducto por API', () => {
  it('se guarda, se lista y quitarla deja rastro en la auditoría del ciclo', async () => {
    const cicloId = await cicloDeMilpa();

    const guardada = await propietario.put(esperadasDe(cicloId), {
      producciones: [{ articuloId: frijolId, cantidad: '20' }],
    });
    const vaciada = await propietario.put(esperadasDe(cicloId), { producciones: [] });

    expect(guardada.estado, JSON.stringify(guardada.cuerpo)).toBe(200);
    expect(guardada.cuerpo[0]).toMatchObject({ articuloId: frijolId, cantidad: '20.0000' });
    expect((await propietario.get(esperadasDe(cicloId))).cuerpo).toEqual([]);
    expect(vaciada.estado).toBe(200);
    expect((await auditoriaDe(cicloId)).map((a) => a.accion)).toContain('corregir');
  });

  it('rechaza el principal, un repetido y una cantidad que no vale', async () => {
    const cicloId = await cicloDeMilpa();
    const mala = (articuloId: string, cantidad: string) =>
      propietario.put(esperadasDe(cicloId), { producciones: [{ articuloId, cantidad }] });

    const principal = await mala(maizId, '5');
    const cero = await mala(frijolId, '0');
    const repetido = await propietario.put(esperadasDe(cicloId), {
      producciones: [
        { articuloId: frijolId, cantidad: '5' },
        { articuloId: frijolId, cantidad: '6' },
      ],
    });

    expect(principal.cuerpo.error.codigo).toBe('produccion_esperada_invalida');
    expect([cero.estado, repetido.cuerpo.error.codigo]).toEqual([400, 'produccion_esperada_invalida']);
  });

  it('sin el permiso de editar el ciclo no se guarda, y sin el de verlo no se lee', async () => {
    const cicloId = await cicloDeMilpa();
    const soloVer: ClienteApi = await crearUsuarioConPermisos(entorno, escenario.cuenta, {
      nombres: 'Solo',
      apellidos: 'Esperadas',
      permisos: ['cultivos.ciclos.ver'],
    });
    const sinPermisos: ClienteApi = await crearUsuarioConPermisos(entorno, escenario.cuenta, {
      nombres: 'Sin',
      apellidos: 'Esperadas',
      permisos: [],
    });

    const escritura = await soloVer.put(esperadasDe(cicloId), { producciones: [] });
    const lectura = await sinPermisos.get(esperadasDe(cicloId));

    expect([escritura.estado, lectura.estado]).toEqual([403, 403]);
  });

  it('exporta y revisa en ensayo el Excel de la producción esperada', async () => {
    const cicloId = await cicloDeMilpa();
    await propietario.put(esperadasDe(cicloId), { producciones: [{ articuloId: frijolId, cantidad: '20' }] });
    const exportado = await propietario.get(`${esperadasDe(cicloId)}/exportar`);
    const plantilla = await propietario.get(`${esperadasDe(cicloId)}/plantilla`);

    const ensayo = await propietario.subirImagen('POST', `${esperadasDe(cicloId)}/importar?ensayo=true`, {
      nombreArchivo: 'producciones-esperadas.xlsx',
      tipoMime: TIPO_XLSX,
      contenido: exportado.cuerpo,
    });

    expect([exportado.estado, plantilla.estado]).toEqual([200, 200]);
    expect(ensayo.cuerpo).toMatchObject({ guardado: false, filas: 1 });
  });

  it('soporte no la cambia trayéndola de Excel: las filas y las cantidades quedan igual', async () => {
    const cicloId = await cicloDeMilpa();
    const poner = (cantidad: string) =>
      propietario.put(esperadasDe(cicloId), { producciones: [{ articuloId: frijolId, cantidad }] });
    await poner('35');
    const { cuerpo: excel } = await propietario.get(`${esperadasDe(cicloId)}/exportar`);
    await poner('20');
    const soporte = await soporteEn(entorno, escenario.cuenta.empresaId);

    for (const ensayo of [true, false]) {
      esperarNoOpera(
        await soporte.subirImagen('POST', `${esperadasDe(cicloId)}/importar?ensayo=${ensayo}`, {
          nombreArchivo: 'producciones-esperadas.xlsx',
          tipoMime: TIPO_XLSX,
          contenido: excel,
        }),
      );
    }

    const { cuerpo: filas } = await propietario.get(esperadasDe(cicloId));
    expect(filas).toMatchObject([{ articuloId: frijolId, cantidad: '20.0000' }]);
    expect(filas).toHaveLength(1);
  });
});

describe('cosecha del coproducto y la producción esperada', () => {
  it('sin ninguna producción esperada cosecha, avisa que la anote y el costo no pasa del saldo', async () => {
    const cicloId = await cicloDeMilpa();

    const cosecha = await cosecharFrijol(cicloId);

    expect(cosecha.estado, JSON.stringify(cosecha.cuerpo)).toBe(201);
    expect(Number(cosecha.cuerpo.costoTotal)).toBeLessThanOrEqual(200);
    expect(cosecha.cuerpo.avisos.map((a: { codigo: string }) => a.codigo)).toEqual([
      'sin_produccion_esperada',
      'coproducto_sin_produccion_esperada',
    ]);
    expect(cosecha.cuerpo.avisos[0].mensaje).toContain(
      'Anote la producción esperada del ciclo para repartir mejor el costo',
    );
  });

  it('con la del principal y la del coproducto repartidas, el frijol cuesta lo que le toca y no avisa', async () => {
    const cicloId = await cicloDeMilpa({ produccionEsperada: '100' });
    await propietario.put(esperadasDe(cicloId), { producciones: [{ articuloId: frijolId, cantidad: '20' }] });

    const cosecha = await cosecharFrijol(cicloId);

    expect(cosecha.estado, JSON.stringify(cosecha.cuerpo)).toBe(201);
    expect(cosecha.cuerpo.avisos).toEqual([]);
    // (200 del saldo + 100 de presupuesto pendiente) × 6 equivalentes entre 160 de producción esperada pendiente.
    expect(cosecha.cuerpo.costoTotal).toBe('11.25');
  });
});
