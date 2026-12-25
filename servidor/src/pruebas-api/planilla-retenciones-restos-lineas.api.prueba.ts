/** PL-EMB-1 (§43.16 G): dos líneas aprobadas por personas distintas (R7) y el traslado de grupo con pagos (R4). */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { insertar } from './soporte/transaccion-de-embargos.js';
import { PERMISOS_DE_PAGOS } from './planilla-pagos.soporte.js';
import { aprobarSemana } from './planilla-embargos-reintegro.soporte.js';
import {
  anularPago,
  autorizar,
  como,
  filaDelPago,
  filasDeRenglones,
  insertarRenglones,
  pagar,
  prepararRetencion,
  quien,
  registrar,
  solicitarLiberacion,
  type Linea,
  type Retencion,
} from './planilla-retenciones.soporte.js';

const entorno = usarEntornoApi();
let base: Retencion;
let segunda: Linea;
let segundoAprobador: string;

beforeAll(async () => {
  base = await prepararRetencion(entorno, 'Dos lineas retenidas');
  const aprobador = await crearUsuarioConPermisos(entorno, base.cuenta, {
    nombres: 'Otro',
    apellidos: 'Aprobador',
    permisos: [...PERMISOS_DE_PAGOS, 'planilla.montos.ver', 'planilla.planillas.aprobar'],
  });
  const planillaId = await aprobarSemana({ ...base, aprobador }, 1);
  const [linea] = await comoPropietario<Linea & { aprobada_por: string }>(
    `select l.*, p.aprobada_por from planilla.lineas_de_recibo l
       join planilla.recibos rc on rc.id = l.recibo_id
       join planilla.planillas p on p.id = rc.planilla_id
      where p.id = $1 and l.descuento_programado_id = $2`,
    [planillaId, base.embargoId],
  );
  segunda = linea!;
  segundoAprobador = linea!.aprobada_por;
});

describe('pagar juntas las dos partes (R7)', () => {
  it('quien aprobó solo la planilla de la liberada paga como cumplida y la coincidencia queda anotada', async () => {
    const enLaSegunda = { ...base, linea: segunda };
    const solicitud = await solicitarLiberacion(enLaSegunda, await registrar(base), '40.00');
    await autorizar(base, solicitud);
    const fila = await filaDelPago(base, '50.00', { coincidencias: ['aprobo_la_planilla'] });

    const pagoId = await como(base, segundoAprobador, async (sql) => {
      const { id } = await insertar<{ id: string }>(sql, 'pagos_de_retenciones', fila);
      await insertarRenglones(sql, [
        ...filasDeRenglones(base, id, [{ monto: '10.00' }]),
        ...filasDeRenglones(enLaSegunda, id, [{ monto: '40.00', disputa: '40.00', autorizacionId: solicitud }]),
      ]);
      return id;
    });

    expect(pagoId).toBeTruthy();
  });
});

describe('la persona pasa a otro grupo de pago con pagos ya hechos (R4)', () => {
  it('el pago vigente y el anulado se van con ella', async () => {
    const vigente = await pagar(base, { renglones: [{ monto: '10.00' }] });
    const anulado = await pagar(base, { renglones: [{ monto: '5.00' }] });
    await anularPago(base, anulado);
    const grupo = await base.cuenta.propietario.post('/api/planilla/grupos-de-pago', {
      codigo: 'R4',
      nombre: 'Grupo de traslado',
      periodicidad: 'quincenal',
      fechaAncla: '2026-01-05',
      localidadId: null,
      activo: true,
    });
    expect(grupo.estado, JSON.stringify(grupo.cuerpo)).toBe(201);
    const [orden] = await comoPropietario<{ trabajador_id: string }>(
      'select trabajador_id from planilla.descuentos_programados where id = $1',
      [base.embargoId],
    );

    await como(base, quien.una, (sql) =>
      sql('select planilla.ubicar_descuentos_de($1, $2, $3)', [
        orden!.trabajador_id,
        base.linea.localidad_id,
        grupo.cuerpo.id,
      ]),
    );

    const pagos = await comoPropietario<{ grupo_de_pago_id: string }>(
      'select grupo_de_pago_id from planilla.pagos_de_retenciones where id = any($1)',
      [[vigente, anulado]],
    );
    expect(pagos.map((pago) => pago.grupo_de_pago_id)).toEqual([grupo.cuerpo.id, grupo.cuerpo.id]);
  });
});
