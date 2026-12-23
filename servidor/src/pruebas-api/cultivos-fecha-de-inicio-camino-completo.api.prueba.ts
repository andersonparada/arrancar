/**
 * CU-9d, caso 38: el camino completo de quien se equivocó de fecha de inicio, hasta corregir el saldo. El último tramo
 * (asignar otra vez la compra con «No, faltaba») es de CU-5f.
 */
import { expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_CICLOS } from './soporte/escenario-de-ciclos.js';
import { propietarioDe, RUTA_DE_ASIGNACIONES } from './soporte/escenario-de-asignaciones.js';
import { crearRubro, rutaDeSaldo } from './soporte/escenario-de-carga-inicial-de-cultivos.js';
import {
  aplicarInsumos,
  armarEscenarioDeCostos,
  asignarCompra,
  cicloNuevo,
  cosechar,
  CORTE_CON_COSTOS as CORTE,
} from './soporte/escenario-de-costos-con-saldo.js';
import {
  anular,
  cambiarFecha,
  prepararLabores,
  registrarLabor,
  saldoDeAperturaAl,
} from './soporte/escenario-de-fecha-de-inicio-de-cultivos.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';

const entorno = usarEntornoApi();
const NUEVA = '2026-08-01';

/** Lo que queda vigente en las bodegas después del inicio: la entrada que alimentó la aplicación. */
async function documentosDeBodega(empresaId: string): Promise<string[]> {
  const filas = await comoPropietario<{ id: string }>(
    `select distinct documento_id as id from inventarios.movimientos
      where empresa_id = $1 and vigente and fecha >= '2026-07-01'`,
    [empresaId],
  );
  return filas.map(({ id }) => id);
}

it('con todo anulado acepta la fecha nueva y deja corregir el saldo sin avisos', async () => {
  const s = await armarEscenarioDeCostos(entorno, 'caminocompleto');
  const propietario = propietarioDe(s.e);
  const rubroId = await crearRubro(s.e.siembras);
  const tipoDeLaborId = await prepararLabores(entorno, s, rubroId);
  const cicloId = await cicloNuevo(s);
  const saldo = (monto: string, fechaDeCorte = CORTE) => ({ fechaDeCorte, renglones: [{ rubroId, monto }] });
  expect((await propietario.post(rutaDeSaldo(cicloId), saldo('25000.00'))).estado).toBe(200);
  const labor = await registrarLabor(s, { cicloId, tipoDeLaborId });
  const aplicacionId = await aplicarInsumos(s, cicloId);
  const compraId = await asignarCompra(s, cicloId, '300');
  const cosechaId = await cosechar(s, cicloId);

  const conTodo = await cambiarFecha(s, NUEVA);
  await anular(s, `/api/cultivos/cosechas/${cosechaId}`);
  await anular(s, `/api/cultivos/aplicaciones/${aplicacionId}`);
  for (const entradaId of await documentosDeBodega(s.e.siembras.cuenta.empresaId))
    await anular(s, `/api/inventarios/entradas/${entradaId}`);
  const conLaborYCompra = await cambiarFecha(s, NUEVA);
  await anular(s, `/api/cultivos/labores/${labor.cuerpo.id}`);
  await anular(s, `${RUTA_DE_ASIGNACIONES}/${compraId}`);
  const sinNada = await cambiarFecha(s, NUEVA);
  const corregido = await propietario.post(`${rutaDeSaldo(cicloId)}/corregir`, {
    ...saldo('21300.00', '2026-07-31'),
    motivo: 'Lo que llevaba en proceso el último día del primer mes',
  });

  expect(conTodo.cuerpo.error.codigo).toBe('inventario_con_fecha_fuera_de_la_carga');
  expect(conLaborYCompra.cuerpo.error).toMatchObject({
    codigo: 'fecha_de_inicio_con_costos_de_cultivos',
    detalles: { porTipo: { labor: 1, compra: 1 } },
  });
  expect(sinNada.estado, JSON.stringify(sinNada.cuerpo)).toBe(200);
  expect(corregido.estado, JSON.stringify(corregido.cuerpo)).toBe(200);
  expect(corregido.cuerpo.avisos).toEqual([]);
  expect(await saldoDeAperturaAl(s, cicloId, '2026-07-31')).toBe(2_130_000);
  const costos = await propietario.get(`${RUTA_DE_CICLOS}/${cicloId}/costos`);
  expect(costos.cuerpo.costoReal).toBe('21300.00');
});
