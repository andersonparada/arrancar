import { beforeAll, describe, expect, it } from 'vitest';
import { crearArticuloDe, crearReferencias } from './cultivos.soporte.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  RUTA_DE_CICLOS,
  armarEscenarioDeSiembras,
  crearParcelaSembrable,
  cuerpoDeCiclo,
  type EscenarioDeSiembras,
} from './soporte/escenario-de-ciclos.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const RUTA = '/api/cultivos/catalogos';
const entorno = usarEntornoApi();
let escenario: EscenarioDeSiembras;
let enCursoId = '';
let planificadoId = '';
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
  const referencias = await crearReferencias(propietario);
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
    expect(JSON.stringify(respuesta.cuerpo.productosDeCiclos)).not.toMatch(/300|37\.|50\./);
    expect(respuesta.cuerpo.cultivos).toEqual([]);
    expect(respuesta.cuerpo.rubros).toEqual([]);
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
