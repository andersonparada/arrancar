/**
 * PL-EMB-2c: el efectivo de una devolución ya entregado no lo anula quien lo registró. Se escribe por debajo del caso de
 * uso, con el rol de la aplicación, porque es la base quien lo cuida.
 */
import { randomUUID } from 'node:crypto';
import { expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { comoUsuario, insertar } from './soporte/transaccion-de-embargos.js';
import { autorizarDevolver, prepararEmbargoRetenido } from './planilla-embargos-reintegro.soporte.js';
import { hoyEnGuatemala } from './soporte/hoy.js';

const entorno = usarEntornoApi();
const ANULAR = `update planilla.abonos_y_reintegros set estado = 'anulado', fecha_de_anulacion = fecha,
  motivo_de_anulacion = 'Se registró por error' where id = $1`;

it('quien lo registró no lo anula; otra persona sí', async () => {
  const base = await prepararEmbargoRetenido(entorno, 'Anular efectivo');
  const autorizacionId = await autorizarDevolver(base, '40.00');
  const [orden] = await comoPropietario<{ localidad_id: string; grupo_de_pago_id: string; creado_por: string }>(
    'select localidad_id, grupo_de_pago_id, creado_por from planilla.descuentos_programados where id = $1',
    [base.embargoId],
  );
  const usuarioId = orden!.creado_por;
  const quien = { cuenta: base.cuenta, usuarioId };
  const hoy = hoyEnGuatemala();
  const reintegro = await comoUsuario(quien, (sql) =>
    insertar<{ id: string }>(sql, 'abonos_y_reintegros', {
      empresa_id: base.cuenta.empresaId,
      descuento_id: base.embargoId,
      localidad_id: orden!.localidad_id,
      grupo_de_pago_id: orden!.grupo_de_pago_id,
      tipo: 'reintegro',
      forma: 'efectivo',
      fecha: hoy,
      monto: '40.00',
      motivo: 'El juzgado levantó la orden',
      autorizacion_id: autorizacionId,
      recibido_por: 'Juan Pérez',
      pagado_por: usuarioId,
      fecha_de_pago: hoy,
    }),
  );
  const anular = (por: string) => comoUsuario({ ...quien, usuarioId: por }, (sql) => sql(ANULAR, [reintegro.id]));

  await expect(anular(usuarioId)).rejects.toThrow(/anula_devolucion_otra_persona/);
  await expect(anular(randomUUID())).resolves.toBeDefined();
});
