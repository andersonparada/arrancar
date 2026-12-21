/**
 * PL-12, alcance de los reportes: quien ve solo una localidad o unos grupos ve solo lo suyo, otra empresa no ve nada, y el
 * ISR de quien ve una parte de la empresa lleva su nota y no muestra lo pagado a la SAT.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { fijarVariableDePlanilla } from './planilla-pagos.soporte.js';
import {
  PERMISOS_DE_DECLARACIONES,
  afiliadoConSueldoMensual,
  inscribirEnElIgss,
  planillaDeMarzo,
} from './planilla-declaraciones.soporte.js';
import type { EscenarioDeTrabajadores } from './planilla-trabajadores.soporte.js';

const entorno = usarEntornoApi();
const FUENTE = 'Acuerdo de prueba de alcance de reportes';
const RUTA = '/api/planilla/reportes';
const PERIODO = '?desde=2026-01-01&hasta=2026-12-31';
const MODULOS = ['terceros', 'planilla'];

let cuenta: CuentaDePrueba;
let ajena: CuentaDePrueba;
let completo: ClienteApi;
let deUnaLocalidad: ClienteApi;
let sinGrupos: ClienteApi;
let primero: EscenarioDeTrabajadores;

const sinLocalidades = PERMISOS_DE_DECLARACIONES.filter((permiso) => permiso !== 'empresas.localidades.ver-todas');
const sinGruposVer = PERMISOS_DE_DECLARACIONES.filter((permiso) => permiso !== 'planilla.grupos-de-pago.ver-todos');

async function terminarA(propia: CuentaDePrueba, escenario: EscenarioDeTrabajadores): Promise<void> {
  const [fila] = await comoPropietario<{ id: string }>(`select id from planilla.trabajadores where tercero_id = $1`, [
    escenario.terceroId,
  ]);
  const respuesta = await propia.propietario.post(`/api/planilla/trabajadores/${fila!.id}/terminar`, {
    confirmoSinInamovilidad: true,
    constaPorEscrito: true,
    fechaDeFin: '2026-03-31',
    causaDeFin: 'renuncia',
  });
  if (respuesta.estado !== 200) throw new Error(`Terminar: ${respuesta.estado} ${JSON.stringify(respuesta.cuerpo)}`);
}

beforeAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = $1`, [FUENTE]);
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: FUENTE,
  });
  if (cifra.estado !== 201) throw new Error(`Cifra: ${cifra.estado} ${JSON.stringify(cifra.cuerpo)}`);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Alcance reportes',
    usuario: 'propietarioalcancerep',
    modulos: MODULOS,
  });
  ajena = await darDeAltaCuenta(entorno, {
    nombre: 'Ajena reportes',
    usuario: 'propietarioajenarep',
    modulos: MODULOS,
  });
  await inscribirEnElIgss(cuenta);
  await fijarVariableDePlanilla(entorno, cuenta.empresaId, {
    clave: 'planilla.isr.mes_de_retencion',
    valor: 'devengo',
  });
  const usuario = (nombres: string, permisos: string[]) =>
    crearUsuarioConPermisos(entorno, cuenta, {
      nombres,
      apellidos: 'De alcance',
      permisos: [...permisos, 'planilla.reportes.ver'],
    });
  const aprobador = await usuario('Aprobador', [...PERMISOS_DE_DECLARACIONES, 'planilla.planillas.aprobar']);
  primero = await afiliadoConSueldoMensual(cuenta, { n: 5, numeroDeAfiliacion: '555005' });
  const segundo = await afiliadoConSueldoMensual(cuenta, { n: 6, numeroDeAfiliacion: '555006' });
  await terminarA(cuenta, primero);
  await terminarA(cuenta, segundo);
  await planillaDeMarzo(cuenta, { escenario: primero, aprobador });
  await planillaDeMarzo(cuenta, { escenario: segundo, aprobador });
  completo = await usuario('Completo', PERMISOS_DE_DECLARACIONES);
  deUnaLocalidad = await usuario('Una localidad', [...sinLocalidades, 'empresas.localidades.ver']);
  sinGrupos = await usuario('Sin grupos', [...sinGruposVer, 'planilla.grupos-de-pago.ver']);
  const id = (await deUnaLocalidad.get('/api/sesion')).cuerpo.usuario.id as string;
  const acceso = await cuenta.propietario.put(`/api/empresas/localidades/accesos/${id}`, {
    localidadIds: [primero.localidadId],
  });
  expect(acceso.estado, JSON.stringify(acceso.cuerpo)).toBeLessThan(300);
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = $1`, [FUENTE]);
});

const pedir = (cliente: ClienteApi, reporte: string) => cliente.get(`${RUTA}/${reporte}${PERIODO}`);
const claves = (columnas: Array<{ clave: string }>) => columnas.map(({ clave }) => clave);
const sinFiniquito = async (cliente: ClienteApi) =>
  ((await pedir(cliente, 'contingencia-laboral')).cuerpo.filas as Array<{ aviso: string }>).filter(
    ({ aviso }) => aviso === 'relacion_terminada_sin_finiquito',
  ).length;

describe('alcance de los reportes', () => {
  it('quien ve una localidad ve solo su recibo en el libro y en el resumen del IGSS; el completo ve los dos', async () => {
    const [libroCompleto, libroParcial] = [
      await pedir(completo, 'libro-de-salarios'),
      await pedir(deUnaLocalidad, 'libro-de-salarios'),
    ];
    const resumen = await pedir(deUnaLocalidad, 'resumen-del-igss');

    expect(libroCompleto.cuerpo.filas).toHaveLength(2);
    expect(libroParcial.cuerpo.filas).toHaveLength(1);
    expect(resumen.cuerpo.filas).toHaveLength(1);
  });

  it('quien ve unos grupos sin el de las planillas no ve ningún recibo', async () => {
    expect((await pedir(sinGrupos, 'libro-de-salarios')).cuerpo.filas).toEqual([]);
    expect((await pedir(sinGrupos, 'costo-de-la-mano-de-obra')).cuerpo.filas).toEqual([]);
  });

  it('otra empresa no ve nada de esta: ni recibos, ni ISR, ni contingencia', async () => {
    const ISR = await pedir(ajena.propietario, 'isr-retenido-por-mes');

    expect((await pedir(ajena.propietario, 'libro-de-salarios')).cuerpo.filas).toEqual([]);
    expect(ISR.cuerpo.filas).toEqual([]);
    expect(ISR.cuerpo.notas.join(' ')).not.toContain('Parcial');
    expect(await sinFiniquito(ajena.propietario)).toBe(0);
  });

  it('la contingencia de quien ve una localidad trae solo sus relaciones terminadas sin finiquito', async () => {
    expect(await sinFiniquito(completo)).toBe(2);
    expect(await sinFiniquito(deUnaLocalidad)).toBe(1);
    expect(await sinFiniquito(sinGrupos)).toBe(0);
  });
});

describe('ISR retenido de quien ve una parte de la empresa', () => {
  it('con la empresa entera muestra el total, lo pagado a la SAT y la diferencia, sin nota de parcial', async () => {
    const { cuerpo } = await pedir(completo, 'isr-retenido-por-mes');

    expect(cuerpo.filas[0]).toMatchObject({ mes: '2026-03-01', retenido: '800.00', diferencia: '800.00' });
    expect(claves(cuerpo.columnas)).toEqual(expect.arrayContaining(['pagado', 'diferencia', 'fechaDePago']));
    expect(cuerpo.notas.join(' ')).not.toContain('Parcial');
  });

  it('con una localidad ve solo lo suyo, con la nota de parcial y sin lo pagado a la SAT ni la diferencia', async () => {
    const { cuerpo } = await pedir(deUnaLocalidad, 'isr-retenido-por-mes');

    expect(cuerpo.filas).toHaveLength(1);
    expect(cuerpo.filas[0]).toMatchObject({ mes: '2026-03-01', retenido: '400.00' });
    expect(cuerpo.notas.join(' ')).toContain('Parcial: no use este total para declarar');
    expect(claves(cuerpo.columnas)).not.toContain('pagado');
    expect(claves(cuerpo.columnas)).not.toContain('diferencia');
    expect(cuerpo.filas[0]).not.toHaveProperty('pagado');
    expect(cuerpo.totales).not.toHaveProperty('pagado');
  });

  it('sin ningún grupo no muestra cifras y avisa que es parcial', async () => {
    const { cuerpo } = await pedir(sinGrupos, 'isr-retenido-por-mes');

    expect(cuerpo.filas).toEqual([]);
    expect(cuerpo.notas.join(' ')).toContain('Parcial: no use este total para declarar');
  });
});
