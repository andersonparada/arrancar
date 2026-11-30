import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  RUTA_DE_PARCELAS,
  crearLocalidadDePrueba,
  cuerpoDeParcela,
  tipoDeParcelaDePrueba,
} from './soporte/escenario-de-parcelas.js';

const REPORTES = '/api/parcelas/reportes';
const SUPERFICIE = `${REPORTES}/superficie-por-localidad-y-uso`;
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let soloVer: ClienteApi;
let conExportar: ClienteApi;
let encargado: ClienteApi;
let localidadDelPropietario: string;
let localidadDelEncargado: string;

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Permisos de reportes',
    usuario: 'propietariopermreportes',
    modulos: ['terceros', 'parcelas'],
  });
  soloVer = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Solo',
    apellidos: 'Reportes',
    permisos: ['parcelas.reportes.ver'],
  });
  conExportar = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Con',
    apellidos: 'Exportar',
    permisos: ['parcelas.reportes.ver', 'parcelas.reportes.exportar'],
  });
  encargado = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Encargado',
    apellidos: 'Dereportes',
    permisos: [
      'parcelas.reportes.ver',
      'parcelas.parcelas.crear',
      'parcelas.parcelas.ver',
      'parcelas.tipos-de-parcela.ver',
      'empresas.localidades.ver',
      'empresas.localidades.crear',
      'empresas.tipos-de-localidad.ver',
    ],
  });
  const tipoId = await tipoDeParcelaDePrueba(cuenta.propietario);
  localidadDelPropietario = await crearLocalidadDePrueba(cuenta.propietario, 'PRR-P');
  localidadDelEncargado = await crearLocalidadDePrueba(encargado, 'PRR-E');
  for (const [localidadId, codigo] of [
    [localidadDelPropietario, 'AJ'],
    [localidadDelEncargado, 'PR'],
  ] as const) {
    const creada = await cuenta.propietario.post(
      RUTA_DE_PARCELAS,
      cuerpoDeParcela({ localidadId, tipoId }, { codigo }),
    );
    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  }
});

describe('permisos de los reportes de Parcelas', () => {
  it('ver reportes no abre contratos, rentas ni valores de inmuebles, que tienen su propio permiso', async () => {
    const abiertos = [await soloVer.get(SUPERFICIE), await soloVer.get(`${REPORTES}/parcelas-incompletas`)];
    const cerrados = [
      await soloVer.get(`${REPORTES}/contratos-de-tenencia`),
      await soloVer.get(`${REPORTES}/calendario-de-rentas`),
      await soloVer.get(`${REPORTES}/inmuebles-y-valores`),
      await soloVer.get(`${REPORTES}/contratos-de-tenencia/exportar`),
    ];

    expect(abiertos.map(({ estado }) => estado)).toEqual([200, 200]);
    expect(cerrados.map(({ estado }) => estado)).toEqual([403, 403, 403, 403]);
  });

  it('exportar pide su propio permiso', async () => {
    const sin = await soloVer.get(`${SUPERFICIE}/exportar`);
    const con = await conExportar.get(`${SUPERFICIE}/exportar`);

    expect(sin.estado).toBe(403);
    expect(con.estado).toBe(200);
  });

  it('sin sesión no se ve nada', async () => {
    const anonimo = entorno.nuevoCliente();

    expect((await anonimo.get(SUPERFICIE)).estado).toBe(401);
  });
});

describe('alcance por localidad en los reportes', () => {
  it('quien solo ve su localidad no suma la ajena y el reporte avisa que es parcial', async () => {
    const propia = (await encargado.get(SUPERFICIE)).cuerpo;
    const completa = (await cuenta.propietario.get(SUPERFICIE)).cuerpo;
    const localidades = (reporte: { filas: Array<{ localidadId: string }> }) => [
      ...new Set(reporte.filas.map(({ localidadId }) => localidadId)),
    ];

    expect(propia.soloLocalidadesAsignadas).toBe(true);
    expect(localidades(propia)).toEqual([localidadDelEncargado]);
    expect(completa.soloLocalidadesAsignadas).toBe(false);
    expect(localidades(completa)).toEqual(expect.arrayContaining([localidadDelPropietario, localidadDelEncargado]));
  });

  it('las parcelas incompletas de otra localidad tampoco se ven', async () => {
    const reporte = (await encargado.get(`${REPORTES}/parcelas-incompletas`)).cuerpo;

    expect(reporte.filas.map(({ codigo }: { codigo: string }) => codigo)).toEqual(['PR']);
  });
});
