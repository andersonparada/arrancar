/**
 * PL-EMB-1, paso 2 (`docs/modulos/diseno-planilla.md` §43.4, §43.6 y §43.10): todo embargo con los datos de su oficio, la
 * referencia guardada, el beneficiario de lo retenido para un tercero y el relleno de las órdenes que ya existían.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { crearTerceroDePrueba } from './soporte/escenario-de-contratos.js';
import { comoUsuario } from './soporte/transaccion-de-embargos.js';
import { RUTA_DE_DESCUENTOS as RUTA, embargoDe, prestamoDe } from './planilla-descuentos.soporte.js';
import {
  alimentosDe,
  codigosDe as codigos,
  crearEmbargoEn as crear,
  empresasDeOficio,
  filaDeLaOrden,
} from './planilla-embargos-oficio.soporte.js';
import type { EmpresaParaEmbargos } from './planilla-embargos-segunda-persona.soporte.js';

const entorno = usarEntornoApi();
const nuevaEmpresa = empresasDeOficio(entorno, 'Oficio');
let empresa: EmpresaParaEmbargos;

beforeAll(async () => {
  empresa = await nuevaEmpresa();
});

describe('el oficio de un embargo', () => {
  it('se guarda con su referencia, el receptor lo pone la base y quién lo registró también', async () => {
    const creado = await crear(empresa, { cuentaDeEntrega: 'no-va', receptorOrdenado: 'Quien sea' });

    expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
    expect(creado.cuerpo.orden).toMatchObject({ oficioNumero: 'O-2026-15', porCompletar: false });
    expect(creado.cuerpo.orden.referencia).toMatch(/^EMB-[0-9A-F]{8}$/);
    const fila = await filaDeLaOrden(creado.cuerpo.id);
    const tercero = await empresa.cuenta.propietario.get(`/api/terceros/${empresa.escenario.terceroId}`);
    expect(fila).toMatchObject({ receptor_ordenado: tercero.cuerpo.nombreMostrar, cuenta_de_entrega: null });
    expect(fila.receptor_fijado_por).toBe(fila.creado_por);
  });

  it.each([
    ['sin el número del oficio', { oficioNumero: null }],
    ['sin quién lo recibió', { recibidaPor: null }],
    ['sin a quién entregar', { entregaOrdenada: null }],
    ['oficio posterior a la recepción', { oficioFecha: '2026-03-01' }],
    ['datos de alimentos en un común', { traeAtrasos: 'no_los_ordena' }],
  ])('se rechaza %s', async (_caso, cambios) => {
    const respuesta = await crear(empresa, cambios);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(400);
    expect(respuesta.cuerpo.error.codigo).toBe('descuento_invalido');
  });

  it('atrasos que no concuerdan con la fecha se rechazan, por el formulario y por la base', async () => {
    const sinFecha = await crear(empresa, alimentosDe({ traeAtrasos: 'si' }));
    const creado = await crear(empresa, alimentosDe());

    expect(sinFecha.estado).toBe(400);
    await expect(
      comoUsuario(
        { cuenta: empresa.cuenta, usuarioId: (await filaDeLaOrden(creado.cuerpo.id)).creado_por as string },
        (sql) =>
          sql(`update planilla.ordenes_de_embargo set trae_atrasos = 'si' where descuento_id = $1`, [creado.cuerpo.id]),
      ),
    ).rejects.toThrow(/datos_de_alimentos_no_concuerdan/);
  });

  it('atrasos de más de seis meses: avisa que se registren dos órdenes', async () => {
    const respuesta = await crear(empresa, alimentosDe({ alimentosAtrasadosDesde: '2025-05-01' }));

    expect(codigos(respuesta.cuerpo)).toContain('alimentos_por_separar');
  });

  it('con otra orden del mismo expediente pregunta qué trae, y el nuevo total se rechaza con la diferencia', async () => {
    const propia = await nuevaEmpresa();
    await propia.registrar({ cuota: '100.00' });

    const sinDecirlo = await crear(propia, { cuota: '150.00', queTraeElOficio: null });
    const total = await crear(propia, { cuota: '150.00', queTraeElOficio: 'nuevo_total' });
    const aumento = await crear(propia, { cuota: '50.00', queTraeElOficio: 'solo_el_aumento' });

    expect(sinDecirlo.estado).toBe(400);
    expect(total.cuerpo.error).toMatchObject({ codigo: 'oficio_con_nuevo_total' });
    expect(total.cuerpo.error.mensaje).toContain('Q50.00');
    expect(aumento.cuerpo.orden.queTraeElOficio).toBe('solo_el_aumento');
  });

  it('ningún embargo entra sin su fila, ni una orden vuelve a quedar sin completar', async () => {
    const creado = await crear(empresa, { expediente: '7' });
    const fila = await filaDeLaOrden(creado.cuerpo.id);
    const como = (texto: string) =>
      comoUsuario({ cuenta: empresa.cuenta, usuarioId: fila.creado_por as string }, (sql) => sql(texto, []));

    await expect(
      comoPropietario(
        `insert into planilla.descuentos_programados (empresa_id, cuenta_id, trabajador_id, localidad_id,
           grupo_de_pago_id, concepto_id, clase, forma, cuota, fecha_de_inicio, fecha_de_notificacion, juzgado,
           expediente, en_la_liquidacion, beneficiario_tercero_id)
         select empresa_id, cuenta_id, trabajador_id, localidad_id, grupo_de_pago_id, concepto_id, clase, forma, cuota,
           fecha_de_inicio, fecha_de_notificacion, juzgado, expediente, en_la_liquidacion, beneficiario_tercero_id
           from planilla.descuentos_programados where id = $1`,
        [creado.cuerpo.id],
      ),
    ).rejects.toThrow(/embargo_sin_(orden|usuario)/);
    await expect(
      como(`update planilla.ordenes_de_embargo set por_completar = true where descuento_id = '${creado.cuerpo.id}'`),
    ).rejects.toThrow(/orden_incompleta/);
  });
});

describe('el beneficiario de lo que se retiene para un tercero', () => {
  it.each(['prestamo_de_tercero', 'cuota_sindical', 'otro_voluntario'])('es obligatorio en %s', async (clase) => {
    const respuesta = await empresa.cuenta.propietario.post(
      RUTA,
      prestamoDe(empresa.escenario, { clase, beneficiarioTerceroId: null }),
    );

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(400);
    expect(respuesta.cuerpo.error.codigo).toBe('descuento_sin_beneficiario');
  });

  it('cambiarlo anota quién lo fijó; completar otros datos del oficio, no', async () => {
    const propia = await nuevaEmpresa();
    const { id } = await propia.registrar();
    const editora = await crearUsuarioConPermisos(entorno, propia.cuenta, {
      nombres: 'Yolanda',
      apellidos: 'Edita',
      permisos: [
        'planilla.descuentos.ver',
        'planilla.descuentos.editar',
        'planilla.embargos.ver',
        'planilla.montos.ver',
        'planilla.grupos-de-pago.ver-todos',
        'empresas.localidades.ver-todas',
      ],
    });
    const registro = await filaDeLaOrden(id);

    const hora = embargoDe(propia.escenario, { recibidaALas: '10:15', origenDeLaHora: 'sello' });
    const conHora = await editora.put(`${RUTA}/${id}`, hora);
    expect(conHora.estado, JSON.stringify(conHora.cuerpo)).toBe(200);
    const completado = await filaDeLaOrden(id);
    const otro = await crearTerceroDePrueba(propia.cuenta.propietario, 'Acreedora del Sur');
    const nuevoAcreedor = embargoDe(propia.escenario, { beneficiarioTerceroId: otro });
    const conAcreedor = await editora.put(`${RUTA}/${id}`, nuevoAcreedor);
    expect(conAcreedor.estado, JSON.stringify(conAcreedor.cuerpo)).toBe(200);
    const cambiado = await filaDeLaOrden(id);

    expect(completado.receptor_fijado_por).toBe(registro.receptor_fijado_por);
    expect(cambiado.receptor_fijado_por).not.toBe(registro.receptor_fijado_por);
    expect(cambiado).toMatchObject({
      receptor_ordenado: expect.stringContaining('Acreedora del Sur'),
      referencia: registro.referencia,
    });
  });
});
