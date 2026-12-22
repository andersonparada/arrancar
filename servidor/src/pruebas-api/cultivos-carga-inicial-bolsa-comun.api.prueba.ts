/**
 * La bolsa común en la carga inicial de Cultivos (CU-9): `cultivos.saldos_de_auxiliares` da por localidad lo asignado y lo
 * cargado por depreciación sin ciclo, menos lo repartido, todo vigente y hasta el corte; y la revisión del cierre da el mismo total.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  RUTA_DE_ASIGNACIONES,
  armarEscenarioDeAsignaciones,
  cuerpoDeAsignacion,
  propietarioDe,
  registrarFactura,
  type EscenarioDeAsignaciones,
} from './soporte/escenario-de-asignaciones.js';
import { instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import {
  crearCicloDeMaiz,
  crearRubro,
  fijarInicio,
  mediador,
  preguntarACultivos,
  rutaDeSaldo,
} from './soporte/escenario-de-carga-inicial-de-cultivos.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import pg from 'pg';
import { configuracion } from '../configuracion.js';

const entorno = usarEntornoApi();
let e: EscenarioDeAsignaciones;
let localidadDos = '';
let rubroId = '';

/** Esta empresa empieza el 1 de enero de 2026: su corte es el 31 de diciembre de 2025. */
const INICIO = '2026-01-01';
const CORTE = '2025-12-31';
const ACTIVO_AJENO = crypto.randomUUID();

const propietario = () => propietarioDe(e);
const alCorte = (fecha = CORTE) =>
  preguntarACultivos(e.siembras, (operador) =>
    mediador.preguntarATodos(operador, 'contabilidad.saldos_de_auxiliares', { fecha, proposito: 'apertura' }),
  );
const bolsaPorLocalidad = async (fecha?: string): Promise<Record<string, number>> =>
  Object.fromEntries(
    (await alCorte(fecha))!.lineas
      .filter((l) => l.rol === 'costos_agricolas_por_distribuir')
      .map((l) => [l.llave, l.montoCentavos]),
  );
const revision = () =>
  preguntarACultivos(e.siembras, (operador) =>
    mediador.preguntarATodos(operador, 'empresas.revisar_cierre_de_carga', {
      empresaId: operador.empresaId,
      fechaDeInicio: INICIO,
    }),
  );

/** Una asignación a la bolsa de la localidad por el monto, con la fecha que se pida (se corrige directo en la base). */
async function asignarALaBolsa(localidadId: string, monto: string, fecha: string): Promise<string> {
  const { lineaId } = await registrarFactura(e, { fechaEmision: '2026-03-10', fechaRecepcion: '2026-03-10' });
  const creada = await propietario().post(
    RUTA_DE_ASIGNACIONES,
    cuerpoDeAsignacion(e, { origen: 'linea_de_compra', origenId: lineaId, monto, cicloId: null, localidadId }),
  );
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  const id = creada.cuerpo.id as string;
  await comoPropietario('update cultivos.asignaciones set fecha = $2 where id = $1', [id, fecha]);
  return id;
}

/** Un cargo por depreciación sin ciclo; el activo es ajeno a la base de la prueba, así que se inserta sin revisar la llave foránea. */
async function cargoPorDepreciacion(entrada: { mes: string; fecha: string; monto: number; anulado: boolean }) {
  const { mes, fecha, monto, anulado } = entrada;
  const conexion = new pg.Client({ connectionString: configuracion.DATABASE_URL_PROPIETARIO });
  await conexion.connect();
  try {
    await conexion.query('begin');
    await conexion.query("set local session_replication_role = 'replica'");
    await conexion.query(
      `insert into cultivos.cargos_por_depreciacion (empresa_id, activo_fijo_id, mes, fecha, localidad_id, rubro_id, monto, forma, estado,
         fecha_de_anulacion, anulado_en, anulado_por, motivo_de_anulacion)
       select $1, $2, $3, $4, $5, $6, $7, 'manual', $8,
         case when $9 then $4::date end, case when $9 then now() end,
         case when $9 then (select id from core.usuarios limit 1) end, case when $9 then 'Prueba' end`,
      [
        e.siembras.cuenta.empresaId,
        ACTIVO_AJENO,
        mes,
        fecha,
        e.siembras.localidadId,
        rubroId,
        monto,
        anulado ? 'anulado' : 'vigente',
        anulado,
      ],
    );
    await conexion.query('commit');
  } finally {
    await conexion.end();
  }
}

async function reparto(entrada: { mes: string; fecha: string; monto: number; anulado: boolean }) {
  const { mes, fecha, monto, anulado } = entrada;
  await comoPropietario(
    `insert into cultivos.repartos (empresa_id, localidad_id, mes, fecha, base, rubro_id, monto, estado,
       fecha_de_anulacion, anulado_en, anulado_por, motivo_de_anulacion)
     select $1, $2, $3, $4, 'manual', $5, $6, $7,
       case when $8 then $4::date end, case when $8 then now() end,
       case when $8 then (select id from core.usuarios limit 1) end, case when $8 then 'Prueba' end`,
    [
      e.siembras.cuenta.empresaId,
      e.siembras.localidadId,
      mes,
      fecha,
      rubroId,
      monto,
      anulado ? 'anulado' : 'vigente',
      anulado,
    ],
  );
}

beforeAll(async () => {
  instalarDestinoFalso();
  e = await armarEscenarioDeAsignaciones(entorno, 'cargabolsa', ['bancos']);
  rubroId = e.rubroId;
  localidadDos = await crearLocalidadDePrueba(propietario(), 'SIE-2');
  await fijarInicio(e.siembras, INICIO);
  const ciclo = await crearCicloDeMaiz(e.siembras);
  const cargado = await propietario().post(rutaDeSaldo(ciclo), {
    fechaDeCorte: CORTE,
    renglones: [{ rubroId: await crearRubro(e.siembras), monto: '10.00' }],
  });
  expect(cargado.estado, JSON.stringify(cargado.cuerpo)).toBe(200);
});

describe('la bolsa común al corte', () => {
  it('en cero, que es lo normal en una carga: sin líneas y con la cifra en 0.00', async () => {
    expect(await bolsaPorLocalidad()).toEqual({});
    expect((await revision())!.cifras.find((c) => c.clave === 'total_bolsa_comun')?.valor).toBe('0.00');
  });

  it('con saldo suma lo asignado y lo cargado sin ciclo, resta lo repartido y deja fuera lo anulado y lo posterior al corte', async () => {
    const localidadUno = e.siembras.localidadId;
    await asignarALaBolsa(localidadUno, '600', '2025-12-15');
    await asignarALaBolsa(localidadUno, '400', CORTE);
    await asignarALaBolsa(localidadUno, '150', '2026-01-05');
    const anulada = await asignarALaBolsa(localidadUno, '777', '2025-12-10');
    expect((await propietario().post(`${RUTA_DE_ASIGNACIONES}/${anulada}/anular`, { motivo: 'Error' })).estado).toBe(
      200,
    );
    await asignarALaBolsa(localidadDos, '100', '2025-12-10');
    await cargoPorDepreciacion({ mes: '2025-12-01', fecha: CORTE, monto: 200, anulado: false });
    await cargoPorDepreciacion({ mes: '2025-11-01', fecha: '2025-11-30', monto: 90, anulado: true });
    await reparto({ mes: '2025-12-01', fecha: CORTE, monto: 300, anulado: false });
    await reparto({ mes: '2025-11-01', fecha: '2025-11-30', monto: 50, anulado: true });
    await reparto({ mes: '2026-01-01', fecha: '2026-01-10', monto: 40, anulado: false });

    const porLocalidad = await bolsaPorLocalidad();

    expect(porLocalidad).toEqual({ [localidadUno]: 90_000, [localidadDos]: 10_000 });
    expect(await bolsaPorLocalidad('2025-12-09')).toEqual({});
  });

  it('el total de la revisión del cierre es la suma por localidad que recibe Contabilidad', async () => {
    const porLocalidad = await bolsaPorLocalidad();
    const total = Object.values(porLocalidad).reduce((suma, centavos) => suma + centavos, 0);

    const cifra = (await revision())!.cifras.find((c) => c.clave === 'total_bolsa_comun');

    expect(total).toBe(100_000);
    expect(cifra?.valor).toBe('1000.00');
  });
});
