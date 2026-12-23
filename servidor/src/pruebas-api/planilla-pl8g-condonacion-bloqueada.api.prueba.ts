/** PL-8g: la condonación que ya tomó una planilla, o cuya relación ya tiene finiquito, no se anula (§37.20). */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_DESCUENTOS, crearDescuento, prestamoDe } from './planilla-descuentos.soporte.js';
import { fijarVariableDePlanilla } from './planilla-pagos.soporte.js';
import {
  calcularYAprobar,
  conPendiente,
  diaDe,
  escenarioNuevo,
  finiquito,
  ordinariaAprobada,
  prepararCuenta,
  terminar,
  type Contexto,
} from './planilla-pl8d-terminar.soporte.js';

const entorno = usarEntornoApi();
let contexto: Contexto;

beforeAll(async () => {
  contexto = await prepararCuenta(entorno, 'condonacionbloqueada');
});

type Caso = Pick<Awaited<ReturnType<typeof conPendiente>>, 'escenario' | 'descuentoId'>;

/** Una deuda perdonada con `solo_avisar`: la condonación no deja novedades. */
async function conPendienteSinNovedad(): Promise<Caso> {
  const escenario = await escenarioNuevo(contexto);
  const { propietario } = contexto.cuenta;
  const deuda = prestamoDe(escenario, { clase: 'deuda_con_el_patrono', cuota: '40.00' });
  const { id } = await crearDescuento(propietario, deuda);
  const terminada = await propietario.post(`${RUTA_DE_DESCUENTOS}/${id}/terminar`, {
    motivo: 'Se le perdona la deuda',
  });
  expect(terminada.estado, JSON.stringify(terminada.cuerpo)).toBe(200);
  return { escenario, descuentoId: id };
}

async function liquidar(caso: Caso): Promise<void> {
  await ordinariaAprobada(contexto, caso.escenario, 0);
  const fin = diaDe(0, 6);
  await terminar(contexto, caso.escenario, fin);
  await calcularYAprobar(contexto, await finiquito(contexto, caso.escenario, { desde: fin, hasta: fin }));
}

async function anular({ descuentoId }: Caso) {
  const [condonacion] = await comoPropietario<{ id: string }>(
    'select id from planilla.condonaciones where descuento_id = $1',
    [descuentoId],
  );
  return contexto.cuenta.propietario.post(
    `${RUTA_DE_DESCUENTOS}/${descuentoId}/condonaciones/${condonacion!.id}/anular`,
    { motivo: 'Se registró por equivocación' },
  );
}

describe('anular una condonación que ya tuvo efecto', () => {
  it('la que ya tomó una planilla aprobada se rechaza', async () => {
    const caso = await conPendiente(contexto, 'condonacion');
    await liquidar(caso);

    const respuesta = await anular(caso);

    expect(respuesta.cuerpo.error.codigo, JSON.stringify(respuesta.cuerpo)).toBe('condonacion_tomada');
  });

  it('con el finiquito aprobado se rechaza aunque no fuera a planilla', async () => {
    await fijarVariableDePlanilla(entorno, contexto.cuenta.empresaId, {
      clave: 'planilla.anticipos.tratamiento_de_condonacion',
      valor: 'solo_avisar',
    });
    const caso = await conPendienteSinNovedad();
    await liquidar(caso);

    const respuesta = await anular(caso);

    expect(respuesta.cuerpo.error.codigo, JSON.stringify(respuesta.cuerpo)).toBe('condonacion_con_finiquito');
  });
});
