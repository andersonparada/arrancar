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
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { sinIdentificadores } from './soporte/sin-identificadores.js';

const RUTA = '/api/cultivos/catalogos';
const entorno = usarEntornoApi();
let escenario: EscenarioDeSiembras;
let enCursoId = '';
let planificadoId = '';
let referencias: ReferenciasDeArticulo;
let maizId = '';
let rastrojoId = '';
let deOtroDestinoId = '';

async function usuarioCon(apellidos: string, permisos: string[]): Promise<ClienteApi> {
  const usuario = await crearUsuarioConPermisos(entorno, escenario.cuenta, {
    nombres: `Solo ${apellidos}`,
    apellidos,
    permisos,
  });
  const usuarioId = (await usuario.get('/api/sesion')).cuerpo.usuario.id as string;
  const acceso = await escenario.cuenta.propietario.put(`/api/empresas/localidades/accesos/${usuarioId}`, {
    localidadIds: [escenario.localidadId],
  });
  expect(acceso.estado).toBe(200);
  return usuario;
}

async function crearCiclo(codigo: string): Promise<string> {
  const parcelaId = await crearParcelaSembrable(escenario, { codigo: `P-${codigo}`, uso: 'cultivo_anual' });
  const creado = await escenario.cuenta.propietario.post(
    RUTA_DE_CICLOS,
    cuerpoDeCiclo(escenario, parcelaId, { codigo }),
  );
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  return creado.cuerpo.id as string;
}

beforeAll(async () => {
  escenario = await armarEscenarioDeSiembras(entorno, 'propietariocatalogocosecha');
  const propietario = escenario.cuenta.propietario;
  referencias = await crearReferencias(propietario);
  maizId = await crearArticuloDe(escenario.cuenta, referencias, {
    tipoDeInventario: 'producto_terminado',
    manejaLotes: true,
  });
  rastrojoId = await crearArticuloDe(escenario.cuenta, referencias, {
    tipoDeInventario: 'producto_terminado',
    manejaLotes: true,
  });
  deOtroDestinoId = await crearArticuloDe(escenario.cuenta, referencias, {
    tipoDeInventario: 'producto_terminado',
    manejaLotes: true,
  });
  const destino = await propietario.post('/api/cultivos/destinos', { nombre: 'Destino ajeno', activo: true });
  const productos = await propietario.put(`/api/cultivos/cultivos/${escenario.anualId}/productos`, {
    productos: [
      { articuloId: maizId, papel: 'principal', cuentaEnProduccion: true, precioDeReferencia: '300.00' },
      {
        articuloId: rastrojoId,
        papel: 'subproducto',
        cuentaEnProduccion: false,
        precioDeReferencia: '37.00',
        mermaNormalPct: '2',
      },
      {
        articuloId: deOtroDestinoId,
        destinoId: destino.cuerpo.id,
        papel: 'coproducto',
        cuentaEnProduccion: true,
        precioDeReferencia: '50.00',
      },
    ],
  });
  expect(productos.estado, JSON.stringify(productos.cuerpo)).toBe(200);
  enCursoId = await crearCiclo('COS-A');
  planificadoId = await crearCiclo('COS-P');
  const sembrado = await propietario.post(`${RUTA_DE_CICLOS}/${enCursoId}/siembra`, { fecha: '2026-06-01' });
  expect(sembrado.estado, JSON.stringify(sembrado.cuerpo)).toBe(200);
});

describe.each([
  ['cultivos.cosechas.crear', 'Cosechador'],
  ['cultivos.perdidas.crear', 'Perdidas'],
])('quien solo tiene %s', (permiso, apellidos) => {
  it('recibe los ciclos abiertos y los productos del ciclo en curso, sin precios ni costos', async () => {
    const usuario = await usuarioCon(apellidos, [permiso]);

    const respuesta = await usuario.get(RUTA);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    const ids = (respuesta.cuerpo.ciclosParaLabor as Array<{ id: string }>).map(({ id }) => id);
    expect(ids).toEqual(expect.arrayContaining([enCursoId, planificadoId]));
    const delCiclo = (respuesta.cuerpo.productosDeCiclos as Array<{ cicloId: string; productos: unknown[] }>).filter(
      (c) => c.cicloId === enCursoId,
    );
    expect(delCiclo).toHaveLength(1);
    expect(delCiclo[0]?.productos).toEqual([
      { articuloId: maizId, articuloNombre: expect.any(String), papel: 'principal', mermaNormalPct: null },
      { articuloId: rastrojoId, articuloNombre: expect.any(String), papel: 'subproducto', mermaNormalPct: '2.00' },
    ]);
    expect(sinIdentificadores(respuesta.cuerpo.productosDeCiclos)).not.toMatch(/300|37\.|50\./);
    expect(respuesta.cuerpo.cultivos).toEqual([]);
    expect(respuesta.cuerpo.rubros).toEqual([]);
  });
});

describe.each([
  ['cultivos.cosechas.ver', 'RevisaCosechas'],
  ['cultivos.perdidas.ver', 'RevisaPerdidas'],
])('quien solo tiene %s', (permiso, apellidos) => {
  it('recibe las localidades para filtrar, sin ciclos, productos ni bodegas', async () => {
    const usuario = await usuarioCon(apellidos, [permiso]);

    const respuesta = await usuario.get(RUTA);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    const localidades = respuesta.cuerpo.localidades as Array<{ id: string }>;
    expect(localidades.map(({ id }) => id)).toContain(escenario.localidadId);
    expect(respuesta.cuerpo.ciclosParaLabor).toEqual([]);
    expect(respuesta.cuerpo.productosDeCiclos).toEqual([]);
    expect(respuesta.cuerpo.bodegasParaCosechar).toEqual([]);
  });
});

describe('quien no cosecha', () => {
  it('con labores no recibe los productos de los ciclos', async () => {
    const operador = await usuarioCon('Laborero', ['cultivos.labores.crear']);

    const respuesta = await operador.get(RUTA);

    expect(respuesta.estado).toBe(200);
    expect(respuesta.cuerpo.productosDeCiclos).toEqual([]);
  });
});

/** Le da al ciclo en curso Q20.00 en proceso para que una pérdida tenga de dónde restar. */
async function cargarInsumosAlCiclo(): Promise<void> {
  const propietario = escenario.cuenta.propietario;
  const bodegaId = await crearBodega(propietario);
  const insumoId = await crearArticuloDe(escenario.cuenta, referencias, { tipoDeInventario: 'materia_prima' });
  await entrada(propietario, {
    bodegaId,
    fecha: '2026-03-01',
    renglones: [{ articuloId: insumoId, cantidad: '100', costoTotal: '200.00' }],
  });
  const rubro = await propietario.post('/api/cultivos/rubros', { nombre: 'Rubro pérdida', orden: 1, activo: true });
  const aplicada = await propietario.post('/api/cultivos/aplicaciones', {
    cicloId: enCursoId,
    fecha: '2026-06-10',
    bodegaId,
    rubroId: rubro.cuerpo.id,
    renglones: [{ articuloId: insumoId, cantidad: '10' }],
  });
  expect(aplicada.estado, JSON.stringify(aplicada.cuerpo)).toBe(201);
}

describe('quien solo registra pérdidas', () => {
  it('recibe las parcelas de cada ciclo con su área, sin montos, y con ellas registra la pérdida', async () => {
    await cargarInsumosAlCiclo();
    const usuario = await usuarioCon('SoloPerdidas', ['cultivos.perdidas.crear']);

    const respuesta = await usuario.get(RUTA);

    const ciclo = (
      respuesta.cuerpo.ciclosParaLabor as Array<{
        id: string;
        parcelas: Array<{ parcelaId: string; areaSembradaM2: string }>;
      }>
    ).find(({ id }) => id === enCursoId);
    expect(ciclo?.parcelas).toHaveLength(1);
    expect(ciclo?.parcelas[0]?.areaSembradaM2).toMatch(/^\d+\.\d{2}$/);
    expect(JSON.stringify(respuesta.cuerpo)).not.toMatch(/saldo|costo|presupuesto|monto/i);
    const parcela = ciclo!.parcelas[0]!;
    const registrada = await usuario.post('/api/cultivos/perdidas', {
      cicloId: enCursoId,
      fecha: '2026-09-15',
      causa: 'granizo',
      parcelas: [{ parcelaId: parcela.parcelaId, superficieM2: parcela.areaSembradaM2 }],
      porcentaje: '25',
      soporte: 'ninguno',
    });
    expect(registrada.estado, JSON.stringify(registrada.cuerpo)).toBe(201);
  });
});
