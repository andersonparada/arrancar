/**
 * PL-EMB-1: la rama de pago del disparador 8 sola, el aviso al aprobar para quien ve embargos y lo que se autoriza tarde.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { registrarLevantamiento } from './soporte/devolucion-de-embargo.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { comoUsuario } from './soporte/transaccion-de-embargos.js';
import { RUTA_DE_DESCUENTOS, planillaConDias } from './planilla-descuentos.soporte.js';
import { RUTA_DE_PLANILLAS } from './planilla-planillas.soporte.js';
import {
  BAJO_MINIMO,
  autorizarDevolver,
  calcular,
  otraOrden,
  prepararEmbargoRetenido,
  reintegrarEmbargo,
  type EmbargoRetenido,
} from './planilla-embargos-reintegro.soporte.js';

const entorno = usarEntornoApi();
let base: EmbargoRetenido;

beforeAll(async () => {
  base = await prepararEmbargoRetenido(entorno, 'Pagar y aprobar');
  await base.configurar('planilla.descuentos.forma_de_reintegro', 'por_bancos');
  await autorizarDevolver(base, '40.00');
});

describe('pagar por SQL el reintegro que esperaba', () => {
  it('se rechaza si entre tanto otra orden alcanzó el dinero', async () => {
    const registrado = await reintegrarEmbargo(base, { monto: '10.00', forma: 'por_banco' });
    expect(registrado.estado, JSON.stringify(registrado.cuerpo)).toBe(201);
    await otraOrden(base);
    const [orden] = await comoPropietario<{ creado_por: string }>(
      'select creado_por from planilla.descuentos_programados where id = $1',
      [base.embargoId],
    );

    const pagar = comoUsuario({ cuenta: base.cuenta, usuarioId: orden!.creado_por }, (sql) =>
      sql(
        `update planilla.abonos_y_reintegros set estado = 'vigente', pagado_por = $2, fecha_de_pago = current_date
          where id = $1 returning 1`,
        [registrado.cuerpo.id, orden!.creado_por],
      ),
    );

    await expect(pagar).rejects.toThrow(/autorizacion_desactualizada/);
  });
});

describe('aprobar con un levantamiento por autorizar', () => {
  it('a quien ve embargos se lo dice por su nombre', async () => {
    const resolucionId = await registrarLevantamiento(base.cuenta.propietario, base.embargoId);
    await base.cuenta.propietario.post(`${RUTA_DE_DESCUENTOS}/${base.embargoId}/terminar`, {
      motivo: 'El juzgado levantó el embargo',
      resolucionId,
    });
    const planillaId = await planillaConDias(base.cuenta, { escenario: base.escenario, semana: 1 });
    await calcular(base, planillaId);

    const quienVeEmbargos = await crearUsuarioConPermisos(entorno, base.cuenta, {
      nombres: 'Aprueba',
      apellidos: 'Y ve embargos',
      permisos: [
        'planilla.planillas.ver',
        'planilla.planillas.aprobar',
        'planilla.montos.ver',
        'planilla.embargos.ver',
        'planilla.grupos-de-pago.ver-todos',
        'empresas.localidades.ver-todas',
      ],
    });

    const respuesta = await quienVeEmbargos.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, BAJO_MINIMO);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(JSON.stringify(respuesta.cuerpo)).toContain('levantamiento_por_autorizar');
    expect(JSON.stringify(respuesta.cuerpo)).toContain('levantamiento de embargo');
  });
});
