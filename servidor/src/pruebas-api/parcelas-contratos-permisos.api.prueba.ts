import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { crearLocalidadDePrueba, tipoDeParcelaDePrueba } from './soporte/escenario-de-parcelas.js';
import {
  RUTA_DE_CONTRATOS as RUTA,
  crearParcelaDePrueba,
  crearTerceroDePrueba,
  cuerpoDeContrato,
} from './soporte/escenario-de-contratos.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let encargado: ClienteApi;
let lector: ClienteApi;
let base: { localidadId: string; contraparteId: string; parcelaIds: string[] };
let tipoId: string;
let localidadDelEncargado: string;
let contador = 0;

const permisosDe = (acciones: string[]) => acciones.map((accion) => `parcelas.contratos.${accion}`);

/** Un contrato del propietario en su localidad (que el encargado no ve). */
async function contratoDelPropietario(cambios: Record<string, unknown> = {}) {
  contador += 1;
  const parcelaId = await crearParcelaDePrueba(
    cuenta.propietario,
    { localidadId: base.localidadId, tipoId },
    `CP-${contador}`,
  );
  const creado = await cuenta.propietario.post(RUTA, cuerpoDeContrato({ ...base, parcelaIds: [parcelaId] }, cambios));
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  return creado.cuerpo;
}

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Permisos de contratos',
    usuario: 'propietariopermcontratos',
    modulos: ['terceros', 'parcelas'],
  });
  encargado = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Encargado',
    apellidos: 'Decontratos',
    permisos: [
      ...permisosDe(['ver', 'crear', 'editar', 'terminar', 'anular', 'eliminar']),
      'parcelas.parcelas.ver',
      'parcelas.parcelas.crear',
      'parcelas.tipos-de-parcela.ver',
      'empresas.localidades.ver',
      'empresas.localidades.crear',
      'empresas.tipos-de-localidad.ver',
    ],
  });
  lector = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Solo',
    apellidos: 'Deparcelas',
    permisos: ['parcelas.parcelas.ver'],
  });
  tipoId = await tipoDeParcelaDePrueba(cuenta.propietario);
  base = {
    localidadId: await crearLocalidadDePrueba(cuenta.propietario, 'CPE-P'),
    contraparteId: await crearTerceroDePrueba(cuenta.propietario, 'Arrendador de Permisos'),
    parcelaIds: [],
  };
  localidadDelEncargado = await crearLocalidadDePrueba(encargado, 'CPE-E');
});

describe('permisos por acción de los contratos', () => {
  it('quien solo ve parcelas no ve, registra ni exporta contratos (ni su plantilla)', async () => {
    const creado = await contratoDelPropietario();

    const respuestas = [
      await lector.get(RUTA),
      await lector.get(`${RUTA}/${creado.id}`),
      await lector.post(RUTA, cuerpoDeContrato({ ...base, parcelaIds: [creado.parcelas[0].parcelaId] })),
      await lector.get(`${RUTA}/exportar`),
      await lector.get(`${RUTA}/plantilla`),
    ];

    expect(respuestas.map(({ estado }) => estado)).toEqual([403, 403, 403, 403, 403]);
  });

  it('cada acción pide su permiso: quien solo ve no edita, termina, anula ni elimina', async () => {
    const creado = await contratoDelPropietario();
    const soloVer = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Consulta',
      apellidos: 'Deverc',
      permisos: [...permisosDe(['ver']), 'parcelas.parcelas.ver'],
    });
    const parcelaIds = [creado.parcelas[0].parcelaId];

    const respuestas = [
      await soloVer.put(`${RUTA}/${creado.id}`, cuerpoDeContrato({ ...base, parcelaIds })),
      await soloVer.post(`${RUTA}/${creado.id}/terminar`, { fecha: '2026-05-31', motivo: 'x' }),
      await soloVer.post(`${RUTA}/${creado.id}/anular`, { motivo: 'x' }),
      await soloVer.delete(`${RUTA}/${creado.id}`),
    ];

    expect(respuestas.map(({ estado }) => estado)).toEqual([403, 403, 403, 403]);
  });
});

describe('alcance por localidad de los contratos', () => {
  it('el encargado no ve los contratos de una localidad que no ve, ni en lista ni por id', async () => {
    const ajeno = await contratoDelPropietario();
    const parcelaPropia = await crearParcelaDePrueba(
      encargado,
      { localidadId: localidadDelEncargado, tipoId },
      'CPE-1',
    );
    const propio = await encargado.post(
      RUTA,
      cuerpoDeContrato({ ...base, localidadId: localidadDelEncargado, parcelaIds: [parcelaPropia] }),
    );

    const lista = await encargado.get(RUTA);
    const ficha = await encargado.get(`${RUTA}/${ajeno.id}`);

    expect(propio.estado, JSON.stringify(propio.cuerpo)).toBe(201);
    const ids = lista.cuerpo.map(({ id }: { id: string }) => id);
    expect(ids).toContain(propio.cuerpo.id);
    expect(ids).not.toContain(ajeno.id);
    expect(ficha.estado).toBe(404);
  });

  it('no puede editar, terminar, anular ni eliminar uno ajeno, ni registrar sobre una parcela ajena', async () => {
    const ajeno = await contratoDelPropietario();
    const parcelaIds = [ajeno.parcelas[0].parcelaId];

    const respuestas = [
      await encargado.put(`${RUTA}/${ajeno.id}`, cuerpoDeContrato({ ...base, parcelaIds })),
      await encargado.post(`${RUTA}/${ajeno.id}/terminar`, { fecha: '2026-05-31', motivo: 'x' }),
      await encargado.post(`${RUTA}/${ajeno.id}/anular`, { motivo: 'x' }),
      await encargado.delete(`${RUTA}/${ajeno.id}`),
      await encargado.post(RUTA, cuerpoDeContrato({ ...base, parcelaIds })),
    ];

    expect(respuestas.map(({ estado }) => estado)).toEqual([404, 404, 404, 404, 404]);
  });
});
