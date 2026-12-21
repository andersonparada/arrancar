import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  RUTA_DE_NOVEDADES,
  crearPlanillaDeLaSemana,
  insertarReciboVacio,
  prepararPlanilla,
  semana,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';

/**
 * Los disparadores y las exclusiones de la migración 0011 (`docs/modulos/diseno-planilla.md` §5.24): valen para todos,
 * así que se prueban con el dueño de la base escribiendo directo, sin pasar por los casos de uso.
 */
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let quienCalcula: string;
let quienAprueba: string;
let semanaEnUso = 40;

const rechazo = (codigo: string) => ({ code: 'AR010', message: codigo });

/** Una planilla de una semana nueva con un recibo vacío, en el estado indicado (se pasa por calculada para aprobarla). */
async function planillaConRecibo(estado: 'borrador' | 'calculada' | 'aprobada') {
  semanaEnUso += 1;
  const periodo = semana(semanaEnUso);
  const planilla = (await crearPlanillaDeLaSemana(cuenta, escenario, semanaEnUso)).id;
  const reciboId = await insertarReciboVacio(cuenta, { escenario, planillaId: planilla, periodo });
  if (estado !== 'borrador') {
    await comoPropietario("update planilla.planillas set estado = 'calculada', calculada_por = $2 where id = $1", [
      planilla,
      quienCalcula,
    ]);
  }
  if (estado === 'aprobada') await aprobar(planilla, quienAprueba);
  return { planilla, reciboId, periodo };
}

const aprobar = (planilla: string, usuario: string, mismaPersona = false) =>
  comoPropietario(
    `update planilla.planillas set estado = 'aprobada', aprobada_por = $2, aprobada_en = now(),
            aprobada_por_la_misma_persona = $3 where id = $1`,
    [planilla, usuario, mismaPersona],
  );

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Protección',
    usuario: 'propietarioproteccion',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta);
  quienCalcula = (await cuenta.propietario.get('/api/sesion')).cuerpo.usuario.id;
  const otro = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Quien aprueba',
    apellidos: 'La planilla',
    permisos: ['planilla.planillas.ver'],
  });
  quienAprueba = (await otro.get('/api/sesion')).cuerpo.usuario.id;
});

describe('exclusión de períodos', () => {
  it('un grupo no tiene dos ordinarias que se crucen, aunque se salte el caso de uso', async () => {
    const existente = await planillaConRecibo('borrador');

    await expect(
      comoPropietario(
        `insert into planilla.planillas (empresa_id, numero, anio, grupo_de_pago_id, tipo, desde, hasta, fecha_de_pago,
            fecha_de_devengo, mes_de_seguridad_social)
         select empresa_id, 9000, 2026, grupo_de_pago_id, 'ordinaria', desde + 3, hasta + 3, hasta, hasta, '2026-01-01'
           from planilla.planillas where id = $1`,
        [existente.planilla],
      ),
    ).rejects.toMatchObject({ code: '23P01', constraint: 'planillas_sin_traslape' });
  });

  it('una persona no está en dos recibos ordinarios vigentes de períodos que se cruzan; si uno se anuló, sí', async () => {
    const primera = await planillaConRecibo('borrador');
    const segunda = (await crearPlanillaDeLaSemana(cuenta, escenario, ++semanaEnUso)).id;

    await expect(
      insertarReciboVacio(cuenta, { escenario, planillaId: segunda, periodo: primera.periodo }),
    ).rejects.toMatchObject({ code: '23P01', constraint: 'recibos_sin_traslape' });

    await comoPropietario('update planilla.recibos set vigente = false where id = $1', [primera.reciboId]);
    await expect(
      insertarReciboVacio(cuenta, { escenario, planillaId: segunda, periodo: primera.periodo }),
    ).resolves.toBeTruthy();
  });
});

describe('planilla aprobada', () => {
  it('sus recibos no se cambian, ni se borran, ni se agregan otros', async () => {
    const { planilla, reciboId, periodo } = await planillaConRecibo('aprobada');

    await expect(
      comoPropietario('update planilla.recibos set devengado = 10, neto = 10 where id = $1', [reciboId]),
    ).rejects.toMatchObject(rechazo('planilla_no_editable'));
    await expect(comoPropietario('delete from planilla.recibos where id = $1', [reciboId])).rejects.toMatchObject(
      rechazo('planilla_no_editable'),
    );
    await expect(insertarReciboVacio(cuenta, { escenario, planillaId: planilla, periodo })).rejects.toMatchObject(
      rechazo('planilla_no_editable'),
    );
  });

  it('el recibo de una aprobada solo cambia su pago y su vigencia (true a false); no se cambia de planilla', async () => {
    const { planilla, reciboId } = await planillaConRecibo('aprobada');
    const borrador = await planillaConRecibo('borrador');

    await comoPropietario("update planilla.recibos set estado_de_pago = 'pagado' where id = $1", [reciboId]);
    await expect(
      comoPropietario('update planilla.recibos set planilla_id = $2 where id = $1', [reciboId, borrador.planilla]),
    ).rejects.toMatchObject(rechazo('planilla_no_editable'));
    await expect(
      comoPropietario('update planilla.recibos set planilla_id = $2 where id = $1', [borrador.reciboId, planilla]),
    ).rejects.toMatchObject(rechazo('planilla_no_editable'));
    await comoPropietario('update planilla.recibos set vigente = false where id = $1', [reciboId]);
    await expect(
      comoPropietario('update planilla.recibos set vigente = true where id = $1', [reciboId]),
    ).rejects.toMatchObject(rechazo('planilla_no_editable'));
  });

  it('al anular una aprobada, sus recibos dejan de ser vigentes y se puede crear otra ordinaria con recibos', async () => {
    const { planilla, reciboId, periodo } = await planillaConRecibo('aprobada');

    await comoPropietario(
      `update planilla.planillas set estado = 'anulada', anulada_por = $2, anulada_en = now(),
              fecha_de_anulacion = current_date, motivo_de_anulacion = 'Error en el período' where id = $1`,
      [planilla, quienAprueba],
    );
    await comoPropietario('update planilla.recibos set vigente = false where id = $1', [reciboId]);
    const nueva = (await crearPlanillaDeLaSemana(cuenta, escenario, semanaEnUso)).id;

    await expect(insertarReciboVacio(cuenta, { escenario, planillaId: nueva, periodo })).resolves.toBeTruthy();
  });

  it('la planilla no cambia de totales ni de período, y solo sigue el camino de estados permitido', async () => {
    const { planilla } = await planillaConRecibo('aprobada');

    await expect(
      comoPropietario('update planilla.planillas set total_neto = 5 where id = $1', [planilla]),
    ).rejects.toMatchObject(rechazo('planilla_no_editable'));
    await expect(
      comoPropietario('update planilla.planillas set hasta = hasta - 1 where id = $1', [planilla]),
    ).rejects.toMatchObject(rechazo('planilla_no_editable'));
    await expect(
      comoPropietario("update planilla.planillas set estado = 'borrador' where id = $1", [planilla]),
    ).rejects.toMatchObject(rechazo('planilla_no_editable'));
    await expect(comoPropietario('delete from planilla.planillas where id = $1', [planilla])).rejects.toMatchObject(
      rechazo('planilla_no_editable'),
    );
  });

  it('se paga, vuelve a aprobada y se anula con su motivo; la anulada ya no cambia', async () => {
    const { planilla } = await planillaConRecibo('aprobada');

    await comoPropietario("update planilla.planillas set estado = 'pagada' where id = $1", [planilla]);
    await comoPropietario("update planilla.planillas set estado = 'aprobada' where id = $1", [planilla]);
    await comoPropietario(
      `update planilla.planillas set estado = 'anulada', anulada_por = $2, anulada_en = now(),
              fecha_de_anulacion = current_date, motivo_de_anulacion = 'Error en el período' where id = $1`,
      [planilla, quienAprueba],
    );

    await expect(
      comoPropietario("update planilla.planillas set estado = 'aprobada' where id = $1", [planilla]),
    ).rejects.toMatchObject(rechazo('planilla_no_editable'));
  });

  it('una novedad tomada por ella no se toca; si la planilla se anuló, solo puede quedar libre', async () => {
    const { planilla } = await planillaConRecibo('aprobada');
    const creada = await cuenta.propietario.post(`${RUTA_DE_NOVEDADES}/campo`, {
      novedades: [
        {
          trabajadorId: escenario.trabajadorId,
          fecha: semana(semanaEnUso).desde,
          clase: 'dias',
          conceptoId: escenario.conceptos.jornal,
          cantidad: '1',
        },
      ],
    });
    const id = creada.cuerpo[0].id;
    await comoPropietario('update planilla.novedades set planilla_id = $1 where id = $2', [planilla, id]);

    await expect(
      comoPropietario("update planilla.novedades set estado = 'anulada' where id = $1", [id]),
    ).rejects.toMatchObject(rechazo('novedad_tomada'));
    await expect(comoPropietario('delete from planilla.novedades where id = $1', [id])).rejects.toMatchObject(
      rechazo('novedad_tomada'),
    );

    await comoPropietario(
      `update planilla.planillas set estado = 'anulada', anulada_por = $2, anulada_en = now(),
              fecha_de_anulacion = current_date, motivo_de_anulacion = 'Error en el período' where id = $1`,
      [planilla, quienAprueba],
    );
    await expect(
      comoPropietario("update planilla.novedades set estado = 'anulada' where id = $1", [id]),
    ).rejects.toMatchObject(rechazo('novedad_tomada'));
    await comoPropietario('update planilla.novedades set planilla_id = null where id = $1', [id]);
  });
});

describe('quien aprueba no es quien intervino (S1)', () => {
  it('un interviniente no puede aprobar, salvo con la excepción de la empresa', async () => {
    const { planilla } = await planillaConRecibo('calculada');
    await comoPropietario(
      "insert into planilla.intervinientes_de_planilla (empresa_id, planilla_id, usuario_id, papel) values ($1, $2, $3, 'novedad')",
      [cuenta.empresaId, planilla, quienAprueba],
    );

    await expect(aprobar(planilla, quienAprueba)).rejects.toMatchObject(rechazo('interviniente_no_puede_aprobar'));
    await expect(aprobar(planilla, quienAprueba, true)).resolves.toBeTruthy();
  });

  it('quien calcula no aprueba (restricción de la tabla) y no hay aprobada sin quien aprueba', async () => {
    const { planilla } = await planillaConRecibo('calculada');

    await expect(aprobar(planilla, quienCalcula)).rejects.toMatchObject({ constraint: 'planillas_misma_persona' });
    await expect(
      comoPropietario("update planilla.planillas set estado = 'aprobada' where id = $1", [planilla]),
    ).rejects.toMatchObject(rechazo('planilla_no_editable'));
  });

  it('con la planilla aprobada, sus intervinientes no se cambian', async () => {
    const { planilla } = await planillaConRecibo('aprobada');

    await expect(
      comoPropietario(
        "insert into planilla.intervinientes_de_planilla (empresa_id, planilla_id, usuario_id, papel) values ($1, $2, $3, 'ajuste')",
        [cuenta.empresaId, planilla, quienCalcula],
      ),
    ).rejects.toMatchObject(rechazo('planilla_no_editable'));
  });
});

describe('condiciones con recibos', () => {
  it('no cambian de salario ni de conceptos; solo el fin de vigencia', async () => {
    await planillaConRecibo('borrador');

    await expect(
      comoPropietario('update planilla.condiciones set salario_base = 500 where id = $1', [escenario.condicionId]),
    ).rejects.toMatchObject(rechazo('condicion_con_recibos'));
    await expect(
      comoPropietario(
        `insert into planilla.conceptos_de_condicion (empresa_id, condicion_id, concepto_id, localidad_id, grupo_de_pago_id)
         select empresa_id, id, $2, localidad_id, grupo_de_pago_id from planilla.condiciones where id = $1`,
        [escenario.condicionId, escenario.conceptos.bono],
      ),
    ).rejects.toMatchObject(rechazo('condicion_con_recibos'));
    await expect(
      comoPropietario('update planilla.condiciones set vigente_hasta = vigente_desde + 100 where id = $1', [
        escenario.condicionId,
      ]),
    ).resolves.toBeTruthy();
    await comoPropietario('update planilla.condiciones set vigente_hasta = null where id = $1', [
      escenario.condicionId,
    ]);
  });

  it('la API no corrige ni elimina una condición con recibos, ni elimina al trabajador', async () => {
    const condicion = (await cuenta.propietario.get(`/api/planilla/trabajadores/${escenario.trabajadorId}`)).cuerpo
      .condiciones[0];
    const corregida = await cuenta.propietario.put(`/api/planilla/condiciones/${escenario.condicionId}`, {
      puestoId: escenario.puestoId,
      grupoDePagoId: escenario.grupoDePagoId,
      localidadId: escenario.localidadId,
      ajustes: { salarioBase: '999' },
    });
    const eliminada = await cuenta.propietario.delete(`/api/planilla/condiciones/${escenario.condicionId}`);
    const trabajador = await cuenta.propietario.delete(`/api/planilla/trabajadores/${escenario.trabajadorId}`);

    expect(condicion.id).toBe(escenario.condicionId);
    expect(corregida.cuerpo.error.codigo).toBe('condicion_con_recibos');
    expect(eliminada.estado).toBeGreaterThanOrEqual(400);
    expect(trabajador.cuerpo.error.codigo).toBe('trabajador_con_registros_que_conservar');
  });

  it('el grupo de pago con planillas no se elimina: queda inactivarlo', async () => {
    const respuesta = await cuenta.propietario.delete(`/api/planilla/grupos-de-pago/${escenario.grupoDePagoId}`);

    expect(respuesta.estado).toBe(409);
  });
});
