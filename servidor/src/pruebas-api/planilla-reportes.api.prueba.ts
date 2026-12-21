/**
 * Los reportes de §13 (PL-12) por la API: permisos, montos, período, filas de una planilla aprobada y Excel.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  RUTA_DE_PLANILLAS,
  crearPlanillaDeLaSemana,
  novedadDeDias,
  prepararPlanilla,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';

const entorno = usarEntornoApi();
const FUENTE = 'Acuerdo de prueba de reportes';
const RUTA = '/api/planilla/reportes';
const PERIODO = '?desde=2026-01-01&hasta=2026-12-31';
const PERMISOS_BASE = ['planilla.planillas.ver', 'planilla.grupos-de-pago.ver-todos', 'empresas.localidades.ver-todas'];

let cuenta: CuentaDePrueba;
let sinMontos: ClienteApi;
let lector: ClienteApi;
let sinPermiso: ClienteApi;
let exportador: ClienteApi;
let exportadorConFicha: ClienteApi;
let aprobador: ClienteApi;

async function planillaAprobada(escenario: EscenarioDePlanilla): Promise<string> {
  const planilla = await crearPlanillaDeLaSemana(cuenta, escenario, 0);
  const lunes = new Date(Date.UTC(2026, 2, 2));
  const novedades = [0, 1, 2, 3, 4].map((dia) =>
    novedadDeDias(escenario, new Date(lunes.getTime() + dia * 86_400_000).toISOString().slice(0, 10)),
  );
  await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/novedades`, { novedades });
  const calculo = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/calcular`, {});
  if (calculo.estado !== 200) throw new Error(`Cálculo: ${calculo.estado} ${JSON.stringify(calculo.cuerpo)}`);
  const aprobada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/aprobar`, {
    motivoBajoMinimo: 'Acuerdo de la finca por temporada baja',
  });
  if (aprobada.estado !== 200) throw new Error(`Aprobar: ${aprobada.estado} ${JSON.stringify(aprobada.cuerpo)}`);
  return planilla.id;
}

beforeAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = $1`, [FUENTE]);
  const alta = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: FUENTE,
  });
  if (alta.estado !== 201) throw new Error(`Cifra: ${alta.estado} ${JSON.stringify(alta.cuerpo)}`);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Reportes',
    usuario: 'propietarioreportes',
    modulos: ['terceros', 'planilla'],
  });
  const usuario = (nombres: string, permisos: string[]) =>
    crearUsuarioConPermisos(entorno, cuenta, { nombres, apellidos: 'De reportes', permisos });
  aprobador = await usuario('Aprobador', [...PERMISOS_BASE, 'planilla.montos.ver', 'planilla.planillas.aprobar']);
  await planillaAprobada(await prepararPlanilla(cuenta));
  sinMontos = await usuario('Sin montos', [...PERMISOS_BASE, 'planilla.reportes.ver', 'planilla.reportes.exportar']);
  lector = await usuario('Lector', [...PERMISOS_BASE, 'planilla.montos.ver', 'planilla.reportes.ver']);
  sinPermiso = await usuario('Sin permiso', ['planilla.montos.ver']);
  const paraExportar = [...PERMISOS_BASE, 'planilla.montos.ver', 'planilla.reportes.ver', 'planilla.reportes.exportar'];
  exportador = await usuario('Exportador', paraExportar);
  exportadorConFicha = await usuario('Exportador con ficha', [...paraExportar, 'planilla.trabajadores.ver']);
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = $1`, [FUENTE]);
});

const claves = (columnas: { clave: string }[]) => columnas.map((columna) => columna.clave);

describe('reportes de planilla (§13)', () => {
  it('el libro de salarios trae una fila por recibo, sus columnas y la suma, sin caché', async () => {
    const respuesta = await lector.get(`${RUTA}/libro-de-salarios${PERIODO}`);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cabeceras['cache-control']).toBe('private, no-store');
    expect(respuesta.cuerpo.filas).toHaveLength(1);
    expect(claves(respuesta.cuerpo.columnas)).toEqual(expect.arrayContaining(['trabajador', 'ordinario', 'liquido']));
    expect(respuesta.cuerpo.totales.liquido).toBe(respuesta.cuerpo.filas[0].liquido);
    expect(respuesta.cuerpo.filas[0].liquido).toMatch(/^\d+\.\d{2}$/);
    expect(respuesta.cuerpo.empresa.nombre).toBeTruthy();
    expect(claves(respuesta.cuerpo.columnas)).toEqual(
      expect.arrayContaining(['bonificacionIncentivo', 'aguinaldo', 'bono14', 'igssLaboral', 'sexo', 'nacionalidad']),
    );
    expect(respuesta.cuerpo.columnas).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ clave: 'diasLaborados', titulo: 'Días trabajados' }),
        expect.objectContaining({ clave: 'diasPagados', titulo: 'Días pagados' }),
      ]),
    );
    expect(respuesta.cuerpo.notas.join(' ')).toContain('no sustituye el libro autorizado por el MINTRAB');
  });

  it('el reporte de dinero exige ver montos y el permiso de reportes', async () => {
    const sinDinero = await sinMontos.get(`${RUTA}/libro-de-salarios${PERIODO}`);
    const sinVer = await sinPermiso.get(`${RUTA}/libro-de-salarios${PERIODO}`);

    expect(sinDinero.estado).toBe(400);
    expect(sinDinero.cuerpo.error.codigo).toBe('montos_sin_permiso');
    expect(sinVer.estado).toBe(403);
  });

  it('los datos incompletos y la contingencia salen sin ver montos, y la contingencia sin sus cifras', async () => {
    const incompletos = await sinMontos.get(`${RUTA}/datos-incompletos${PERIODO}`);
    const sin = await sinMontos.get(`${RUTA}/contingencia-laboral${PERIODO}`);
    const con = await lector.get(`${RUTA}/contingencia-laboral${PERIODO}`);

    expect(incompletos.estado).toBe(200);
    expect(incompletos.cuerpo.notas.join(' ')).toContain('Muestra solo lo de las localidades');
    expect(sin.estado).toBe(200);
    expect(claves(sin.cuerpo.columnas)).not.toContain('monto');
    expect(claves(con.cuerpo.columnas)).toContain('monto');
    expect(sin.cuerpo.filas.map((f: { aviso: string }) => f.aviso)).toContain('empresa_no_inscrita');
  });

  it('la nota de sueldos no deducibles no da por hecho el régimen del ISR', async () => {
    const respuesta = await lector.get(`${RUTA}/sueldos-no-deducibles${PERIODO}`);
    const notas = respuesta.cuerpo.notas.join(' ');

    expect(notas).toContain('Si la empresa tributa en el Régimen sobre las Utilidades');
    expect(notas).toContain('Régimen Opcional Simplificado no aplica');
    expect(notas).toContain('se calculó pero no se presentó o no se pagó');
  });

  it('el resumen del IGSS, los sueldos sin planilla del IGSS y los demás reportes responden con sus columnas', async () => {
    const reportes = [
      'resumen-del-igss',
      'sueldos-no-deducibles',
      'costo-de-la-mano-de-obra',
      'saldos-de-provisiones',
      'isr-retenido-por-mes',
      'finiquitos-del-periodo',
    ];
    for (const reporte of reportes) {
      const respuesta = await lector.get(`${RUTA}/${reporte}${PERIODO}`);
      expect(respuesta.estado, `${reporte}: ${JSON.stringify(respuesta.cuerpo)}`).toBe(200);
      expect(respuesta.cuerpo.columnas.length, reporte).toBeGreaterThan(2);
    }
  });

  it('el costo de la mano de obra separa las áreas internas de una misma localidad y cuadra con el reparto', async () => {
    const [costo] = (await comoPropietario<{ id: string; empresa_id: string }>(
      `select id, empresa_id from planilla.costos_de_recibo order by id limit 1`,
      [],
    )) as [{ id: string; empresa_id: string }];
    const [administracion, bodega] = (await comoPropietario<{ id: string }>(
      `insert into empresas.departamentos (empresa_id, codigo, nombre)
       values ($1, 'ADM-R', 'Administración'), ($1, 'BOD-R', 'Bodega') returning id`,
      [costo.empresa_id],
    )) as [{ id: string }, { id: string }];
    await comoPropietario(
      `begin; set local session_replication_role = replica;
       insert into planilla.costos_de_recibo (empresa_id, recibo_id, localidad_id, grupo_de_pago_id, destino,
         localidad_de_destino_id, departamento_id, salarial, cargas)
       select empresa_id, recibo_id, localidad_id, grupo_de_pago_id, destino, localidad_de_destino_id, '${bodega.id}',
         salarial - round(salarial / 2, 2), cargas - round(cargas / 2, 2)
       from planilla.costos_de_recibo where id = '${costo.id}';
       update planilla.costos_de_recibo
       set departamento_id = '${administracion.id}', salarial = round(salarial / 2, 2), cargas = round(cargas / 2, 2)
       where id = '${costo.id}';
       commit;`,
      [],
    );

    const respuesta = await lector.get(`${RUTA}/costo-de-la-mano-de-obra${PERIODO}`);

    const filas = respuesta.cuerpo.filas as { departamento: string }[];
    expect(filas.map((fila) => fila.departamento).sort()).toEqual(['Administración', 'Bodega']);
    const [suma] = (await comoPropietario<{ total: string }>(
      `select sum(salarial + cargas)::text as total from planilla.costos_de_recibo`,
      [],
    )) as [{ total: string }];
    expect(respuesta.cuerpo.totales.total).toBe(suma.total);
  });

  it('lo no pagado de la planilla aprobada sale como «Por pagar» con su neto', async () => {
    const respuesta = await lector.get(`${RUTA}/sueldos-pagados-y-por-pagar${PERIODO}`);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo.filas).toHaveLength(1);
    const libro = await lector.get(`${RUTA}/libro-de-salarios${PERIODO}`);
    expect(respuesta.cuerpo.filas[0]).toMatchObject({ forma: 'Por pagar', monto: libro.cuerpo.totales.liquido });
    expect(respuesta.cuerpo.totales.monto).toBe(libro.cuerpo.totales.liquido);
  });

  it('el saldo de provisiones lista al trabajador con lo provisionado', async () => {
    const respuesta = await lector.get(`${RUTA}/saldos-de-provisiones${PERIODO}`);

    expect(respuesta.cuerpo.filas.length).toBeGreaterThan(0);
    expect(respuesta.cuerpo.filas[0]).toHaveProperty('aguinaldo');
  });

  it('un período al revés o de más de un año se rechaza', async () => {
    const alReves = await lector.get(`${RUTA}/libro-de-salarios?desde=2026-12-31&hasta=2026-01-01`);
    const largo = await lector.get(`${RUTA}/libro-de-salarios?desde=2024-01-01&hasta=2026-12-31`);

    expect(alReves.cuerpo.error.codigo).toBe('rango_de_reporte_invalido');
    expect(largo.cuerpo.error.codigo).toBe('rango_de_reporte_invalido');
  });

  it('exportar exige su permiso y entrega un Excel con el nombre del reporte', async () => {
    const sinExportar = await lector.get(`${RUTA}/libro-de-salarios/exportar${PERIODO}`);
    const excel = await cuenta.propietario.get(`${RUTA}/libro-de-salarios/exportar${PERIODO}`);

    expect(sinExportar.estado).toBe(403);
    expect(excel.estado).toBe(200);
    expect(String(excel.cabeceras['content-disposition'])).toMatch(
      /^attachment; filename="libro-de-salarios-2026-01-01-a-2026-12-31\.xlsx"$/,
    );
    expect((excel.cuerpo as Buffer).subarray(0, 2).toString()).toBe('PK');
  });

  it('el libro de salarios y el resumen del IGSS exigen además ver trabajadores para exportarse (consultarlos no), y cada exportación queda en el rastro', async () => {
    for (const reporte of ['libro-de-salarios', 'resumen-del-igss']) {
      const sinFicha = await exportador.get(`${RUTA}/${reporte}/exportar${PERIODO}`);
      expect(sinFicha.estado, reporte).toBe(403);
      expect((await exportador.get(`${RUTA}/${reporte}${PERIODO}`)).estado, reporte).toBe(200);
    }
    const aprobado = await exportadorConFicha.get(`${RUTA}/libro-de-salarios/exportar${PERIODO}`);
    const otro = await exportador.get(`${RUTA}/isr-retenido-por-mes/exportar${PERIODO}`);
    const rastro = await comoPropietario<{ reporte: string }>(
      `select anterior->>'reporte' as reporte from core.auditoria
        where recurso = 'planilla.reportes' and accion = 'exportar' and empresa_id = $1`,
      [cuenta.empresaId],
    );

    expect(aprobado.estado).toBe(200);
    expect(otro.estado).toBe(200);
    // Quedan las dos exportaciones del libro (la del propietario, antes, y la de este usuario); la del ISR no es de datos personales.
    expect(rastro.map((fila) => fila.reporte)).toEqual(['libro-de-salarios', 'libro-de-salarios']);
  });

  it('consultar un reporte tiene su propio límite de 60 por minuto por usuario', async () => {
    const cliente = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Insistente',
      apellidos: 'De reportes',
      permisos: [...PERMISOS_BASE, 'planilla.reportes.ver'],
    });
    let ultima = await cliente.get(`${RUTA}/datos-incompletos${PERIODO}`);
    for (let i = 1; i < 60; i += 1) ultima = await cliente.get(`${RUTA}/datos-incompletos${PERIODO}`);
    const pasada = await cliente.get(`${RUTA}/datos-incompletos${PERIODO}`);

    expect(ultima.estado).toBe(200);
    expect(pasada.estado).toBe(429);
    expect(pasada.cuerpo.error.codigo).toBe('demasiados_impresos_de_planilla');
  });
});
