import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearCuadrilla, cuadrillaPropia } from './planilla-cuadrillas.soporte.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  RUTA_DE_NOVEDADES,
  RUTA_DE_PLANILLAS,
  crearPlanillaDeLaSemana,
  novedadDeDias,
  prepararPlanilla,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';

/** Las novedades que dejará El día de la cuadrilla (PL-DIA-1): precio copiado, horas ordinarias y conceptos de ley. */
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let aprobador: ClienteApi;
let sinMontos: ClienteApi;
let planillaId: string;
let horaOrdinariaId: string;

const FUENTE = 'Acuerdo de prueba del día de la cuadrilla';
const BORRAR_CIFRA = `delete from planilla.parametros_legales where fuente = '${FUENTE}'`;
const MOTIVO = { motivoBajoMinimo: 'Acuerdo de la finca por temporada baja' };
const FIN = '2026-03-06';

type Concepto = { id: string; codigo: string; claveDeSistema: string | null };
const conceptosDeLaEmpresa = async () => (await cuenta.propietario.get('/api/planilla/conceptos')).cuerpo as Concepto[];

/** Como la deja el día: con su asistencia y su documento de origen. */
async function insertarNovedadDelDia(datos: {
  fecha: string;
  clase: 'horas_ordinarias' | 'unidades';
  conceptoId: string;
  cantidad: string;
  precio: string;
  parte: string;
}): Promise<void> {
  const asistenciaId = await asistenciaDe(datos.fecha);
  await comoPropietario(
    `insert into planilla.novedades (empresa_id, trabajador_id, localidad_id, grupo_de_pago_id, fecha, clase,
        concepto_id, cantidad, precio, parte_del_dia, origen, modulo_de_origen, documento_de_origen_id,
        asistencia_del_dia_id)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'dia_de_cuadrilla', 'planilla', $11, $12)`,
    [
      cuenta.empresaId,
      escenario.trabajadorId,
      escenario.localidadId,
      escenario.grupoDePagoId,
      datos.fecha,
      datos.clase,
      datos.conceptoId,
      datos.cantidad,
      datos.precio,
      datos.parte,
      randomUUID(),
      asistenciaId,
    ],
  );
}

/**
 * La asistencia de la persona en la fecha, con su cuadrilla y su día. Sus disparadores solo revisan al insertarla (la
 * parte es la de un medio día), no las novedades que se le cuelgan a mano.
 */
async function asistenciaDe(fecha: string): Promise<string> {
  const [previa] = await comoPropietario<{ id: string }>(
    `select a.id from planilla.asistencias_del_dia a join planilla.dias_de_cuadrilla d on d.id = a.dia_id
      where a.trabajador_id = $1 and d.fecha = $2`,
    [escenario.trabajadorId, fecha],
  );
  if (previa) return previa.id;
  const cuadrillaId = await crearCuadrilla(cuenta, cuadrillaPropia(escenario));
  const ubicacion = [cuenta.empresaId, escenario.localidadId, escenario.grupoDePagoId];
  const [dia] = await comoPropietario<{ id: string }>(
    `insert into planilla.dias_de_cuadrilla (empresa_id, localidad_id, grupo_de_pago_id, cuadrilla_id, fecha)
     values ($1, $2, $3, $4, $5) returning id`,
    [...ubicacion, cuadrillaId, fecha],
  );
  const [asistencia] = await comoPropietario<{ id: string }>(
    `insert into planilla.asistencias_del_dia (empresa_id, localidad_id, grupo_de_pago_id, dia_id, trabajador_id,
        situacion, parte, causa_del_dia_incompleto, con_sueldo)
     values ($1, $2, $3, $4, $5, 'presente', 0.5, 'acordado', false) returning id`,
    [...ubicacion, dia!.id, escenario.trabajadorId],
  );
  return asistencia!.id;
}

const calcular = (id: string) => cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${id}/calcular`, {});
const recibosDe = async (cliente: ClienteApi, id: string) =>
  (await cliente.get(`${RUTA_DE_PLANILLAS}/${id}/recibos`)).cuerpo;
const lineasDe = async (cliente: ClienteApi, id: string, codigo: string) =>
  (await recibosDe(cliente, id))[0].lineas.filter((linea: { codigo: string }) => linea.codigo === codigo);

beforeAll(async () => {
  await comoPropietario(BORRAR_CIFRA, []);
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: FUENTE,
  });
  if (cifra.estado !== 201) throw new Error(`Cifra: ${cifra.estado} ${JSON.stringify(cifra.cuerpo)}`);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Día de cuadrilla',
    usuario: 'propietariodiacuadrilla',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta);
  horaOrdinariaId = (await conceptosDeLaEmpresa()).find(({ codigo }) => codigo === 'HORA_ORD')!.id;
  const ver = ['planilla.planillas.ver', 'planilla.grupos-de-pago.ver-todos', 'empresas.localidades.ver-todas'];
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'Del día',
    permisos: [...ver, 'planilla.planillas.aprobar', 'planilla.montos.ver'],
  });
  sinMontos = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Sin montos',
    apellidos: 'Del día',
    permisos: [...ver, 'planilla.novedades.ver'],
  });
  planillaId = (await crearPlanillaDeLaSemana(cuenta, escenario, 0)).id;
});

afterAll(async () => {
  await comoPropietario(BORRAR_CIFRA, []);
});

describe('novedades del día de la cuadrilla', () => {
  it('«Novedades» no admite precio, ni horas ordinarias, ni el concepto de horas ordinarias como horas extra', async () => {
    const enviar = (novedad: Record<string, unknown>) =>
      cuenta.propietario.post(`${RUTA_DE_NOVEDADES}/campo`, { novedades: [novedad] });
    const base = { ...novedadDeDias(escenario, '2026-03-02'), trabajadorId: escenario.trabajadorId };

    expect((await enviar({ ...base, precio: '12.00' })).estado).toBe(400);
    expect((await enviar({ ...base, clase: 'horas_ordinarias', conceptoId: horaOrdinariaId })).estado).toBe(400);
    const comoExtra = await enviar({ ...base, clase: 'horas', conceptoId: horaOrdinariaId, cantidad: '2' });
    expect(comoExtra.cuerpo.error.codigo).toBe('concepto_no_sirve_para_la_novedad');
  });

  it('la base no deja precio en una novedad escrita a mano', async () => {
    const registrada = await cuenta.propietario.post(`${RUTA_DE_NOVEDADES}/campo`, {
      novedades: [novedadDeDias(escenario, '2026-03-02')],
    });
    const [novedad] = registrada.cuerpo as Array<{ id: string }>;

    await expect(
      comoPropietario('update planilla.novedades set precio = 5 where id = $1', [novedad!.id]),
    ).rejects.toThrow('novedades_precio_valido');
  });

  it('se calculan con su precio copiado, que no ve quien no tiene permiso de montos', async () => {
    const destajo = { conceptoId: escenario.conceptos.destajo, clase: 'unidades' as const };
    await insertarNovedadDelDia({ ...destajo, fecha: '2026-03-03', cantidad: '8', precio: '12', parte: '1' });
    await insertarNovedadDelDia({
      conceptoId: horaOrdinariaId,
      clase: 'horas_ordinarias',
      fecha: '2026-03-04',
      cantidad: '8',
      precio: '16',
      parte: '1',
    });

    expect((await calcular(planillaId)).estado).toBe(200);

    expect(await lineasDe(cuenta.propietario, planillaId, 'DESTAJO')).toMatchObject([
      { valor: '12.0000', monto: '96.00' },
    ]);
    expect(await lineasDe(cuenta.propietario, planillaId, 'HORA_ORD')).toMatchObject([
      { valor: '16.0000', monto: '128.00' },
    ]);
    expect(await lineasDe(sinMontos, planillaId, 'DESTAJO')).toMatchObject([{ valor: null, monto: null }]);
    const ruta = `${RUTA_DE_PLANILLAS}/${planillaId}/novedades`;
    const precios = async (cliente: ClienteApi) =>
      (await cliente.get(ruta)).cuerpo.map((novedad: { precio: string | null }) => novedad.precio);
    expect(await precios(cuenta.propietario)).toEqual([null, '12.0000', '16.0000']);
    expect(await precios(sinMontos)).toEqual([null, null, null]);
  });

  it('no se anulan desde «Novedades»', async () => {
    const [fila] = await comoPropietario<{ id: string }>(
      `select id from planilla.novedades where trabajador_id = $1 and origen = 'dia_de_cuadrilla' limit 1`,
      [escenario.trabajadorId],
    );

    const anulada = await cuenta.propietario.post(`${RUTA_DE_NOVEDADES}/${fila!.id}/anular`, {});

    expect(anulada.cuerpo.error.codigo).toBe('novedad_del_dia_de_cuadrilla');
  });
});

/** Una empresa de antes de PL-DIA: sin los conceptos nuevos y con un concepto propio que ocupa uno de sus códigos. */
async function dejarComoEmpresaDeAntes(): Promise<void> {
  // Lo calculado antes de borrar los conceptos ya puede llevar complementos: una empresa de antes no los tenía.
  await comoPropietario(`delete from planilla.lineas_de_recibo where empresa_id = $1 and fecha is not null`, [
    cuenta.empresaId,
  ]);
  await comoPropietario(
    `delete from planilla.conceptos where empresa_id = $1
       and clave_de_sistema in ('complemento_salario_minimo', 'complemento_al_jornal')`,
    [cuenta.empresaId],
  );
  await comoPropietario(
    `insert into planilla.conceptos (empresa_id, codigo, nombre, tipo, naturaleza, forma_de_calculo, orden_en_recibo,
        afecta_seguridad_social, afecta_isr, afecta_indemnizacion, afecta_aguinaldo_bono14, afecta_vacaciones,
        cuenta_para_minimo)
     values ($1, 'COMPL_MINIMO', 'Ajuste propio', 'ingreso', 'salario_ordinario', 'monto_fijo', 900,
             true, true, true, true, true, true)
     on conflict do nothing`,
    [cuenta.empresaId],
  );
}

const nuevos = () =>
  comoPropietario<{ codigo: string }>(
    `select codigo from planilla.conceptos where empresa_id = $1
       and clave_de_sistema in ('complemento_salario_minimo', 'complemento_al_jornal') order by orden_en_recibo`,
    [cuenta.empresaId],
  );

describe('conceptos de ley en empresas que ya existen', () => {
  it('caso 17: calcular siembra los que faltan, con `_2` si el código está ocupado, y calcula', async () => {
    await dejarComoEmpresaDeAntes();

    const respuesta = await calcular(planillaId);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(await nuevos()).toEqual([{ codigo: 'COMPL_MINIMO_2' }, { codigo: 'COMPL_JORNAL' }]);
  });

  it('la migración los inserta con las mismas reglas', async () => {
    await dejarComoEmpresaDeAntes();
    const migracion = new URL(
      '../modulos/planilla/migraciones/0101_pl_dia_1_conceptos_de_ley_en_empresas.sql',
      import.meta.url,
    );

    await comoPropietario(await readFile(migracion, 'utf8'), []);

    expect(await nuevos()).toEqual([{ codigo: 'COMPL_MINIMO_2' }, { codigo: 'COMPL_JORNAL' }]);
  });
});

describe('el finiquito y el día de la cuadrilla', () => {
  it('caso 18: con horas sin planilla aprobada no se liquida', async () => {
    const aprobada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, {
      ...MOTIVO,
      motivoDiasSinAnotar: 'Solo se anotó el día de prueba',
    });
    expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
    await insertarNovedadDelDia({
      conceptoId: horaOrdinariaId,
      clase: 'horas_ordinarias',
      fecha: '2026-03-05',
      cantidad: '8',
      precio: '16',
      parte: '1',
    });
    const terminada = await cuenta.propietario.post(`/api/planilla/trabajadores/${escenario.trabajadorId}/terminar`, {
      confirmoSinInamovilidad: true,
      confirmoRenunciaEscritaYVoluntaria: true,
      fechaDeFin: FIN,
      causaDeFin: 'fin_de_plazo_u_obra',
    });
    expect(terminada.estado, JSON.stringify(terminada.cuerpo)).toBe(200);
    const finiquito = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/finiquito`, {
      grupoDePagoId: escenario.grupoDePagoId,
      desde: FIN,
      hasta: FIN,
    });

    const bloqueada = await calcular(finiquito.cuerpo.id);

    expect(bloqueada.cuerpo.error.codigo).toBe('finiquito_con_salarios_pendientes');
    expect(JSON.stringify(bloqueada.cuerpo.error)).toContain('novedades_sin_aprobar');
  });
});
