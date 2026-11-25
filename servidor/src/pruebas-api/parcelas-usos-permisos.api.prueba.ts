import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  RUTA_DE_PARCELAS as RUTA,
  crearLocalidadDePrueba,
  cuerpoDeParcela,
  tipoDeParcelaDePrueba,
} from './soporte/escenario-de-parcelas.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let encargado: ClienteApi;
let lector: ClienteApi;
let localidadDelPropietario: string;
let localidadDelEncargado: string;
let tipoId: string;
let contador = 0;

const permisosDe = (recurso: string, acciones: string[]) => acciones.map((accion) => `parcelas.${recurso}.${accion}`);
const uso = (cambios: Record<string, unknown> = {}) => ({ uso: 'pastoreo', desde: '2026-01-01', ...cambios });

/** Una parcela del propietario con su primer uso abierto: devuelve los dos ids. */
async function parcelaConUso(): Promise<{ id: string; usoId: string }> {
  contador += 1;
  const creada = await cuenta.propietario.post(
    RUTA,
    cuerpoDeParcela(
      { localidadId: localidadDelPropietario, tipoId },
      { codigo: `UP-${contador}`, nombre: `Permisos ${contador}` },
    ),
  );
  const ficha = await cuenta.propietario.post(`${RUTA}/${creada.cuerpo.id}/usos`, uso());
  return { id: creada.cuerpo.id as string, usoId: ficha.cuerpo.usos[0].id as string };
}

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Permisos de usos',
    usuario: 'propietariopermusos',
    modulos: ['terceros', 'parcelas'],
  });
  encargado = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Encargado',
    apellidos: 'Deusos',
    permisos: [
      ...permisosDe('parcelas', ['ver', 'crear']),
      ...permisosDe('usos', ['crear', 'eliminar']),
      ...permisosDe('tipos-de-parcela', ['ver']),
      'empresas.localidades.ver',
      'empresas.localidades.crear',
      'empresas.tipos-de-localidad.ver',
    ],
  });
  lector = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Solo',
    apellidos: 'Lector',
    permisos: permisosDe('parcelas', ['ver']),
  });
  localidadDelPropietario = await crearLocalidadDePrueba(cuenta.propietario, 'UP-P');
  localidadDelEncargado = await crearLocalidadDePrueba(encargado, 'UP-E');
  tipoId = await tipoDeParcelaDePrueba(cuenta.propietario);
});

describe('permisos y alcance de los usos', () => {
  it('quien solo ve no abre, cierra, elimina ni importa', async () => {
    const { id, usoId } = await parcelaConUso();

    const respuestas = [
      await lector.post(`${RUTA}/${id}/usos`, uso({ desde: '2027-01-01' })),
      await lector.post(`/api/parcelas/usos/${usoId}/cerrar`, { hasta: '2026-06-30' }),
      await lector.delete(`/api/parcelas/usos/${usoId}`),
      await lector.get('/api/parcelas/usos/plantilla'),
    ];

    expect(respuestas.map(({ estado }) => estado)).toEqual([403, 403, 403, 403]);
  });

  it('cerrar es de «crear» y eliminar es aparte: quien solo elimina no abre ni cierra', async () => {
    const { id, usoId } = await parcelaConUso();
    const soloEliminar = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Eliminador',
      apellidos: 'Deusos',
      permisos: [...permisosDe('parcelas', ['ver']), ...permisosDe('usos', ['eliminar'])],
    });

    const abrir = await soloEliminar.post(`${RUTA}/${id}/usos`, uso({ desde: '2027-01-01' }));
    const cerrar = await soloEliminar.post(`/api/parcelas/usos/${usoId}/cerrar`, { hasta: '2026-06-30' });

    expect([abrir.estado, cerrar.estado]).toEqual([403, 403]);
  });

  it('quien no ve la localidad de la parcela no abre ni toca sus usos', async () => {
    const { id, usoId } = await parcelaConUso();
    const propia = await encargado.post(
      RUTA,
      cuerpoDeParcela({ localidadId: localidadDelEncargado, tipoId }, { codigo: 'ENC-1', nombre: 'Del encargado' }),
    );

    const ajena = await encargado.post(`${RUTA}/${id}/usos`, uso({ desde: '2027-01-01' }));
    const cerrar = await encargado.post(`/api/parcelas/usos/${usoId}/cerrar`, { hasta: '2026-06-30' });
    const eliminar = await encargado.delete(`/api/parcelas/usos/${usoId}`);
    const suya = await encargado.post(`${RUTA}/${propia.cuerpo.id}/usos`, uso());

    expect([ajena.estado, cerrar.estado, eliminar.estado, suya.estado]).toEqual([404, 404, 404, 201]);
  });
});
