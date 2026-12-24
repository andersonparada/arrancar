/**
 * PL-EMB-1, 3b (`docs/modulos/diseno-planilla.md` §43.7): la devolución que esperaba se vuelve a medir al pagarla, por la
 * API, también la antigua sin autorización.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_DESCUENTOS } from './planilla-descuentos.soporte.js';
import {
  autorizarDevolver,
  codigoDe,
  otraOrden,
  prepararEmbargoRetenido,
  reintegrarEmbargo,
  type EmbargoRetenido,
} from './planilla-embargos-reintegro.soporte.js';

const entorno = usarEntornoApi();
let base: EmbargoRetenido;

beforeAll(async () => {
  base = await prepararEmbargoRetenido(entorno, 'Pagar devoluciones');
  await base.configurar('planilla.descuentos.forma_de_reintegro', 'por_bancos');
  await autorizarDevolver(base, '90.00');
});

const porBanco = async (monto: string): Promise<string> => {
  const registrado = await reintegrarEmbargo(base, { monto, forma: 'por_banco' });
  expect(registrado.estado, JSON.stringify(registrado.cuerpo)).toBe(201);
  return registrado.cuerpo.id as string;
};

const pagar = (reintegroId: string, quien: ClienteApi = base.cuenta.propietario) =>
  quien.post(`${RUTA_DE_DESCUENTOS}/${base.embargoId}/reintegros/${reintegroId}/pagar`, {
    forma: 'transferencia',
    cuentaBancariaId: base.cuentaBancariaId,
  });

/** Un reintegro «por pagar» como los de antes de este paso: sin autorización. Solo el dueño puede escribirlo así. */
async function reintegroAntiguo(): Promise<string> {
  const disparador = 'alter table planilla.abonos_y_reintegros %s trigger proteger_devolucion_de_embargo';
  await comoPropietario(disparador.replace('%s', 'disable'), []);
  const [creado] = await comoPropietario<{ id: string }>(
    `insert into planilla.abonos_y_reintegros (empresa_id, descuento_id, localidad_id, grupo_de_pago_id, tipo, forma,
        fecha, monto, motivo, estado, creado_por)
     select empresa_id, id, localidad_id, grupo_de_pago_id, 'reintegro', 'por_banco', current_date, 5, $2, 'por_pagar',
            creado_por
       from planilla.descuentos_programados where id = $1 returning id`,
    [base.embargoId, 'Reintegro registrado antes del cambio'],
  );
  await comoPropietario(disparador.replace('%s', 'enable'), []);
  return creado!.id;
}

describe('pagar la devolución que esperaba', () => {
  it('no la paga quien la autorizó; otra persona sí', async () => {
    const id = await porBanco('10.00');

    const propio = await pagar(id, base.autorizador);
    const pagado = await pagar(id);

    expect(codigoDe(propio)).toBe('devuelve_otra_persona');
    expect(pagado.estado, JSON.stringify(pagado.cuerpo)).toBe(200);
  });

  it('el antiguo sin autorización ya no se paga', async () => {
    const respuesta = await pagar(await reintegroAntiguo());

    expect(codigoDe(respuesta)).toBe('devolucion_sin_autorizar');
  });

  it('con otra orden aparecida entre tanto ya no se paga', async () => {
    const id = await porBanco('10.00');
    await otraOrden(base);

    const respuesta = await pagar(id);

    expect(codigoDe(respuesta)).toBe('autorizacion_desactualizada');
  });
});
