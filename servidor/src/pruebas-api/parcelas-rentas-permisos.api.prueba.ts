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

const RENTAS = '/api/parcelas/rentas';
const FUTURO = { fechaDeInicio: '2090-01-01', fechaDeFin: '2090-12-31' };

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let encargado: ClienteApi;
let soloContratos: ClienteApi;
let soloVer: ClienteApi;
let base: { localidadId: string; contraparteId: string; parcelaIds: string[] };
let tipoId: string;
let localidadDelEncargado: string;
let contador = 0;

type Contrato = { id: string; cuotas: Array<{ id: string }> };

async function contratoDe(usuario: ClienteApi, localidadId: string): Promise<Contrato> {
  contador += 1;
  const parcelaId = await crearParcelaDePrueba(usuario, { localidadId, tipoId }, `RP-${contador}`);
  const creado = await usuario.post(RUTA, cuerpoDeContrato({ ...base, localidadId, parcelaIds: [parcelaId] }, FUTURO));
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  return creado.cuerpo;
}

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Permisos de rentas',
    usuario: 'propietariopermrentas',
    modulos: ['terceros', 'parcelas'],
  });
  const comunes = [
    'parcelas.contratos.ver',
    'parcelas.contratos.crear',
    'parcelas.parcelas.ver',
    'parcelas.parcelas.crear',
    'parcelas.tipos-de-parcela.ver',
    'empresas.localidades.ver',
    'empresas.localidades.crear',
    'empresas.tipos-de-localidad.ver',
  ];
  encargado = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Encargado',
    apellidos: 'Derentas',
    permisos: [...comunes, 'parcelas.rentas.ver', 'parcelas.rentas.marcar'],
  });
  soloVer = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Consulta',
    apellidos: 'Derentas',
    permisos: ['parcelas.rentas.ver'],
  });
  soloContratos = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Contratos',
    apellidos: 'Sinrentas',
    permisos: ['parcelas.contratos.ver'],
  });
  tipoId = await tipoDeParcelaDePrueba(cuenta.propietario);
  base = {
    localidadId: await crearLocalidadDePrueba(cuenta.propietario, 'RPE-P'),
    contraparteId: await crearTerceroDePrueba(cuenta.propietario, 'Arrendador de Permisos de Rentas'),
    parcelaIds: [],
  };
  localidadDelEncargado = await crearLocalidadDePrueba(encargado, 'RPE-E');
});

describe('permisos de las rentas', () => {
  it('ver no es marcar: quien solo ve las cuotas no las marca, desmarca ni omite', async () => {
    const contrato = await contratoDe(cuenta.propietario, base.localidadId);
    const cuotaId = contrato.cuotas[0]!.id;

    const lista = await soloVer.get(RENTAS);
    const respuestas = [
      await soloVer.post(`${RENTAS}/${cuotaId}/marcar`, {}),
      await soloVer.post(`${RENTAS}/${cuotaId}/desmarcar`),
      await soloVer.post(`${RENTAS}/${cuotaId}/omitir`, { motivo: 'x' }),
    ];

    expect(lista.estado).toBe(200);
    expect(respuestas.map(({ estado }) => estado)).toEqual([403, 403, 403]);
  });

  it('quien ve contratos pero no rentas no lista las cuotas', async () => {
    const respuesta = await soloContratos.get(RENTAS);

    expect(respuesta.estado).toBe(403);
  });
});

describe('alcance por localidad de las rentas', () => {
  it('el encargado no ve las cuotas de una localidad que no ve ni puede marcarlas', async () => {
    const ajeno = await contratoDe(cuenta.propietario, base.localidadId);
    const propio = await contratoDe(encargado, localidadDelEncargado);

    const lista = await encargado.get(RENTAS);
    const marcarAjena = await encargado.post(`${RENTAS}/${ajeno.cuotas[0]!.id}/marcar`, {});
    const omitirAjena = await encargado.post(`${RENTAS}/${ajeno.cuotas[0]!.id}/omitir`, { motivo: 'x' });
    const marcarPropia = await encargado.post(`${RENTAS}/${propio.cuotas[0]!.id}/marcar`, {});

    const ids = lista.cuerpo.map(({ id }: { id: string }) => id);
    expect(ids).toContain(propio.cuotas[0]!.id);
    expect(ids).not.toContain(ajeno.cuotas[0]!.id);
    expect([marcarAjena.estado, omitirAjena.estado]).toEqual([404, 404]);
    expect(marcarPropia.estado).toBe(200);
  });

  it('el propietario ve las cuotas de las dos localidades', async () => {
    const lista = await cuenta.propietario.get(RENTAS);
    const localidades = new Set(lista.cuerpo.map(({ localidadId }: { localidadId: string }) => localidadId));

    expect(localidades.has(base.localidadId)).toBe(true);
    expect(localidades.has(localidadDelEncargado)).toBe(true);
  });
});
