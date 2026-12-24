import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  RUTA_DE_CICLOS,
  armarEscenarioDeSiembras,
  crearParcelaSembrable,
  cuerpoDeCiclo,
  type EscenarioDeSiembras,
} from './soporte/escenario-de-ciclos.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const RUTA = '/api/cultivos/catalogos';
const entorno = usarEntornoApi();
let propio: EscenarioDeSiembras;
let ajeno: EscenarioDeSiembras;
let operador: ClienteApi;
let abiertoId: string;
let anuladoId: string;
let deOtraLocalidadId: string;
let deOtraCuentaId: string;

async function crearCiclo(escena: EscenarioDeSiembras, codigo: string): Promise<string> {
  const parcelaId = await crearParcelaSembrable(escena, { codigo: `P-${codigo}`, uso: 'cultivo_anual' });
  const creado = await escena.cuenta.propietario.post(RUTA_DE_CICLOS, cuerpoDeCiclo(escena, parcelaId, { codigo }));
  expect(creado.estado).toBe(201);
  return creado.cuerpo.id as string;
}

async function idsParaLabor(usuario: ClienteApi): Promise<string[]> {
  const respuesta = await usuario.get(RUTA);
  expect(respuesta.estado).toBe(200);
  return (respuesta.cuerpo.ciclosParaLabor as Array<{ id: string }>).map(({ id }) => id);
}

beforeAll(async () => {
  propio = await armarEscenarioDeSiembras(entorno, 'propietarioparalabor');
  ajeno = await armarEscenarioDeSiembras(entorno, 'propietarioajenoparalabor');
  // Quien solo registra labores: sin ciclos.ver, con una localidad que él mismo crea (queda asignada a él).
  operador = await crearUsuarioConPermisos(entorno, propio.cuenta, {
    nombres: 'Solo',
    apellidos: 'Registra',
    permisos: [
      'cultivos.labores.crear',
      'empresas.localidades.ver',
      'empresas.localidades.crear',
      'empresas.tipos-de-localidad.ver',
    ],
  });
  const suLocalidadId = await crearLocalidadDePrueba(operador, 'LAB-OP');
  const suEscenario = { ...propio, localidadId: suLocalidadId };
  abiertoId = await crearCiclo(suEscenario, 'LAB-A');
  anuladoId = await crearCiclo(suEscenario, 'LAB-X');
  const anulado = await propio.cuenta.propietario.post(`${RUTA_DE_CICLOS}/${anuladoId}/anular`, { motivo: 'Prueba' });
  expect(anulado.estado).toBe(200);
  deOtraLocalidadId = await crearCiclo(propio, 'LAB-O');
  deOtraCuentaId = await crearCiclo(ajeno, 'LAB-J');
});

describe('ciclos para elegir al registrar una labor', () => {
  it('quien solo tiene labores.crear recibe sus ciclos abiertos, sin los anulados ni los de otra localidad', async () => {
    const ids = await idsParaLabor(operador);

    expect(ids).toEqual([abiertoId]);
    expect(ids).not.toContain(anuladoId);
    expect(ids).not.toContain(deOtraLocalidadId);
  });

  it('entrega las parcelas del ciclo con su código, nombre y área sembrada, sin saldos, costos ni porcentaje del presupuesto', async () => {
    const ciclo = (await operador.get(RUTA)).cuerpo.ciclosParaLabor[0];

    expect(ciclo).toEqual({
      id: abiertoId,
      codigo: 'LAB-A',
      nombre: 'Maíz de primera',
      localidadId: expect.any(String),
      estado: 'planificado',
      baseDeLaCosecha: null,
      parcelas: [
        {
          parcelaId: expect.any(String),
          parcelaCodigo: 'P-LAB-A',
          parcelaNombre: 'P-LAB-A',
          areaSembradaM2: expect.stringMatching(/^\d+(\.\d+)?$/),
        },
      ],
    });
    const campos = ['baseDeLaCosecha', 'codigo', 'estado', 'id', 'localidadId', 'nombre', 'parcelas'];
    expect(Object.keys(ciclo).sort()).toEqual(campos);
  });

  it('el propietario ve los abiertos de todas sus localidades y nunca los de otra cuenta', async () => {
    const ids = await idsParaLabor(propio.cuenta.propietario);

    expect(ids.sort()).toEqual([abiertoId, deOtraLocalidadId].sort());
    expect(ids).not.toContain(deOtraCuentaId);
    expect(await idsParaLabor(ajeno.cuenta.propietario)).toEqual([deOtraCuentaId]);
  });
});

describe('listas para elegir al asignar costos', () => {
  it('quien solo ve asignaciones recibe los rubros y los ciclos abiertos, y quien no tiene ninguna lista no entra', async () => {
    const asignador = await crearUsuarioConPermisos(entorno, propio.cuenta, {
      nombres: 'Asignador',
      apellidos: 'Costos',
      permisos: ['cultivos.asignaciones.ver', 'cultivos.asignaciones.crear'],
    });
    const respuesta = await asignador.get(RUTA);
    expect(respuesta.estado).toBe(200);
    expect(Array.isArray(respuesta.cuerpo.rubros)).toBe(true);
    expect(respuesta.cuerpo.rubros.length).toBeGreaterThan(0);
    expect(respuesta.cuerpo.cultivos).toEqual([]);

    const sinPermisos = await crearUsuarioConPermisos(entorno, propio.cuenta, {
      nombres: 'Sinlistas',
      apellidos: 'Nada',
      permisos: ['cultivos.rubros.ver'],
    });
    expect((await sinPermisos.get(RUTA)).estado).toBe(403);
  });

  it('quien solo ve repartos recibe las localidades y los rubros para repartir', async () => {
    const repartidor = await crearUsuarioConPermisos(entorno, propio.cuenta, {
      nombres: 'Repartidor',
      apellidos: 'Costos',
      permisos: ['cultivos.repartos.ver'],
    });
    const respuesta = await repartidor.get(RUTA);
    expect(respuesta.estado).toBe(200);
    expect(respuesta.cuerpo.rubros.length).toBeGreaterThan(0);
    expect(respuesta.cuerpo.cultivos).toEqual([]);
  });

  it('quien solo ve cargos por depreciación recibe las localidades, los ciclos y los rubros para cargar', async () => {
    const depreciador = await crearUsuarioConPermisos(entorno, propio.cuenta, {
      nombres: 'Depreciador',
      apellidos: 'Costos',
      permisos: ['cultivos.cargos-por-depreciacion.ver'],
    });
    const respuesta = await depreciador.get(RUTA);
    expect(respuesta.estado).toBe(200);
    expect(respuesta.cuerpo.rubros.length).toBeGreaterThan(0);
    expect(respuesta.cuerpo.cultivos).toEqual([]);
  });
});
