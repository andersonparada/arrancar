/**
 * CT-ORI-f, P-5: tampoco se elimina un saldo inicial ni se anula una división si un costo se anuló en un día distinto del
 * que contó en el auxiliar. Las pruebas van en orden y comparten las dos empresas: una con la contabilidad iniciada y sus
 * compras, y otra sin iniciar.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { enlazarCostosManuales } from './soporte/contabilidad-de-modulos.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { datosDeActivo } from './soporte/escenario-de-activos.js';
import { ACTIVOS, DIVISIONES, auditoriaDe, dividir } from './soporte/escenario-de-divisiones.js';
import { instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import * as apertura from './soporte/escenario-de-hechos-de-la-apertura.js';
import * as puentes from './soporte/escenario-de-puente-de-activos.js';
import { SALDOS, cargarSaldo, datosDeSaldo } from './soporte/escenario-de-saldos-de-activos.js';
import { saldoAl, type EmpresaDeApertura } from './soporte/escenario-de-apertura-de-activos.js';

const DEL_SALDO =
  'Este activo tuvo costos que se anularon en otra fecha, por eso su saldo inicial no se puede eliminar: hay que ' +
  'conservar su historial. Corrija el saldo en vez de eliminarlo. Si el activo no debía cargarse, consulte al contador.';
const DE_LA_DIVISION =
  'El activo nuevo ya tuvo una mejora, una baja, un traslado, un componente o una división propia, aunque estén ' +
  'anulados, o un costo anulado en otra fecha. Por eso la división ya no se puede anular. La división no cambió el ' +
  'costo total: solo lo repartió entre los dos activos. Si el reparto quedó mal, consulte al contador.';
const HOY = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Guatemala' });
const OBRA = { enConstruccion: true, fechaDeInicioDeUso: null, depreciacionAcumuladaFiscal: '0.00' };
const SALDO_DE_OBRA = { ...OBRA, depreciacionAcumuladaContable: '0.00', costo: '1000.00' };

const entorno = usarEntornoApi();
let p: puentes.EmpresaDePuente;
let s: EmpresaDeApertura;

const usuario = () => p.e.cuenta.propietario;
const auditorias = async (empresaId: string) =>
  comoPropietario('select count(*)::int as n from core.auditoria where empresa_id = $1', [empresaId]);
const cargaDeLaPuente = async (accion: 'cerrar' | 'reabrir') => puentes.exigir(await puentes.carga(p, accion));

async function costoManual(propietario: typeof s.cuenta.propietario, activoId: string, fecha: string) {
  const costo = {
    contrapartida: 'compra_sin_factura',
    claseDeCosto: 'adquisicion',
    fecha,
    monto: '500.00',
    documentoDeSoporte: 'Factura',
  };
  puentes.exigir(await propietario.post(`${ACTIVOS}/${activoId}/costos`, costo), 201);
}

const fecharCostos = (activoId: string) =>
  comoPropietario(
    `update activos_fijos.costos set creado_en = $2
      where activo_id = $1 and origen in ('linea_de_compra', 'manual')`,
    [activoId, puentes.DICIEMBRE],
  );

async function anularCostos(propietario: typeof s.cuenta.propietario, activoId: string): Promise<void> {
  const lista = (await propietario.get(`${ACTIVOS}/${activoId}/costos`)).cuerpo.costos as Array<{
    id: string;
    origen: string;
  }>;
  for (const { id, origen } of lista) {
    if (origen !== 'manual' && origen !== 'linea_de_compra') continue;
    puentes.exigir(await propietario.post(`/api/activos-fijos/costos/${id}/anular`, { motivo: 'No era así' }));
  }
}

/** Un costo de una compra y uno manual, los dos de diciembre. */
async function costosDeDiciembre(activoId: string): Promise<void> {
  const { lineaId } = await puentes.comprar(p);
  await puentes.capitalizarLinea(p, { lineaId, activoId, monto: '10000.00', instante: puentes.DICIEMBRE });
  await puentes.enElInstante(puentes.DICIEMBRE, () => costoManual(usuario(), activoId, '2025-12-10'));
  await fecharCostos(activoId);
}

/** Lo que un rechazo no puede cambiar del mayor y de la cuadratura. */
async function contabilidad() {
  const cuadratura = await usuario().get(`/api/contabilidad/reportes/cuadraturas?corte=${HOY}`);
  puentes.exigir(cuadratura);
  const diferencias = (cuadratura.cuerpo.diferencias as Array<{ cuentaId: string }>).filter(
    ({ cuentaId }) => cuentaId === p.cuentas.obra,
  );
  return { obra: await saldoAl(p.cuentas.obra, HOY), puente: await puentes.puente(p), diferencias };
}

async function saldoDeObra(cambios: Record<string, unknown> = {}): Promise<string> {
  const creado = await cargarSaldo(p.e.cuenta, p.e.claseVehiculosId, { ...SALDO_DE_OBRA, ...cambios });
  return creado.activoId as string;
}

beforeAll(async () => {
  instalarDestinoFalso();
  p = await puentes.prepararPuente(entorno, 'saldoconanulados', { sinCompraPrevia: true });
  // Un costo manual no pasa por la puente de compras: sale de la cuenta de su procedencia (CT-ORI-g).
  await enlazarCostosManuales(usuario());
  s = await apertura.empresaDesdeMarzo(entorno, 'saldosininiciar');
});

describe('un saldo inicial de obra, con la contabilidad iniciada', () => {
  let obra = '';

  it('con un costo de compra y uno manual anulados otro día no se elimina, y corregirlo se permite', async () => {
    await cargaDeLaPuente('reabrir');
    obra = await saldoDeObra();
    await costosDeDiciembre(obra);
    await cargaDeLaPuente('cerrar');
    await anularCostos(usuario(), obra);
    await cargaDeLaPuente('reabrir');
    const antes = await auditorias(p.e.cuenta.empresaId);

    const respuesta = await usuario().delete(`${SALDOS}/${obra}`);

    puentes.exigir(respuesta, 422);
    expect(respuesta.cuerpo.error).toMatchObject({ codigo: 'activo_con_costos_anulados', mensaje: DEL_SALDO });
    expect(await auditorias(p.e.cuenta.empresaId)).toEqual(antes);
    const corregido = datosDeSaldo(p.e.claseVehiculosId, { ...SALDO_DE_OBRA, descripcion: 'Galera' });
    puentes.exigir(await usuario().put(`${SALDOS}/${obra}`, corregido));
  });

  it('al rearmar, construcciones en curso queda en el saldo, la puente en lo comprado y cuadra', async () => {
    await cargaDeLaPuente('cerrar');

    expect(await contabilidad()).toEqual({ obra: 100_000, puente: 1_000_000, diferencias: [] });
  });

  it('se elimina el saldo sin otros costos y el que tuvo uno anulado el mismo día, con sus costos en la auditoría', async () => {
    await cargaDeLaPuente('reabrir');
    const limpio = await saldoDeObra({ descripcion: 'Bodega' });
    const delDia = await saldoDeObra({ descripcion: 'Corral' });
    await costoManual(usuario(), delDia, '2025-12-10');
    await anularCostos(usuario(), delDia);

    for (const id of [limpio, delDia]) puentes.exigir(await usuario().delete(`${SALDOS}/${id}`), 204);

    const [fila] = await comoPropietario<{ anterior: { costos: Array<{ origen: string }> } }>(
      `select anterior from core.auditoria
        where recurso = 'activos-fijos.saldos-iniciales' and accion = 'eliminar' and registro_id = $1`,
      [delDia],
    );
    expect(fila!.anterior.costos.map(({ origen }) => origen).sort()).toEqual(['manual', 'saldo_inicial']);
    await cargaDeLaPuente('cerrar');
  });
});

describe('una división con costos en el activo nuevo', () => {
  /** Una obra de dos piezas dividida en dos, con la división anterior a los costos que se le agreguen. */
  async function obraDividida(descripcion: string) {
    const datos = { descripcion, cantidad: 2, fechaDeAdquisicion: '2025-12-05' };
    const creado = await usuario().post(ACTIVOS, datosDeActivo(p.e.claseVehiculosId, datos));
    puentes.exigir(creado, 201);
    const origen = creado.cuerpo.id as string;
    // El costo del origen es anterior a la división, también después de moverle a esta su marca de tiempo.
    const antesDeDividir = '2025-12-05T18:00:00Z';
    await puentes.enElInstante(antesDeDividir, () => costoManual(usuario(), origen, '2025-12-05'));
    await comoPropietario('update activos_fijos.costos set creado_en = $2 where activo_id = $1', [
      origen,
      antesDeDividir,
    ]);
    const hecha = await dividir(p.e.cuenta, origen, { cantidad: 1, fecha: '2025-12-06' });
    puentes.exigir(hecha, 201);
    return hecha.cuerpo as { id: string; activoNuevoId: string };
  }

  const anular = (divisionId: string) => usuario().post(`${DIVISIONES}/${divisionId}/anular`, { motivo: 'Error' });

  it('con uno de compra y uno manual anulados otro día no se anula y la cuadratura no cambia', async () => {
    await cargaDeLaPuente('reabrir');
    const { id, activoNuevoId } = await obraDividida('Cercos');
    await comoPropietario('update activos_fijos.divisiones set creado_en = $2 where id = $1', [
      id,
      '2025-12-06T12:00:00Z',
    ]);
    await costosDeDiciembre(activoNuevoId);
    await cargaDeLaPuente('cerrar');
    await anularCostos(usuario(), activoNuevoId);
    const antes = { auditoria: await auditorias(p.e.cuenta.empresaId), mayor: await contabilidad() };

    const respuesta = await anular(id);

    puentes.exigir(respuesta, 422);
    expect(respuesta.cuerpo.error).toMatchObject({
      codigo: 'division_con_movimientos_posteriores',
      mensaje: DE_LA_DIVISION,
    });
    expect({ auditoria: await auditorias(p.e.cuenta.empresaId), mayor: await contabilidad() }).toEqual(antes);
    expect(antes.mayor.diferencias).toEqual([]);
  });

  it('anulado el mismo día, se anula y la auditoría guarda los costos del activo nuevo', async () => {
    const { id, activoNuevoId } = await obraDividida('Postes');
    await costoManual(usuario(), activoNuevoId, '2025-12-10');
    await anularCostos(usuario(), activoNuevoId);

    puentes.exigir(await anular(id));

    const [fila] = await auditoriaDe(id, 'anular');
    expect((fila!.anterior.nuevo as { costos: unknown[] }).costos).toEqual(
      expect.arrayContaining([expect.objectContaining({ origen: 'manual', estado: 'anulado' })]),
    );
  });
});

describe('sin la contabilidad iniciada y con Contabilidad apagada', () => {
  let obra = '';
  const eliminar = async () => {
    const respuesta = await s.cuenta.propietario.delete(`${SALDOS}/${obra}`);
    puentes.exigir(respuesta, 422);
    expect(respuesta.cuerpo.error.mensaje).toBe(DEL_SALDO);
  };

  it('el saldo con un costo anulado otro día tampoco se elimina', async () => {
    obra = (await cargarSaldo(s.cuenta, s.claseId, SALDO_DE_OBRA)).activoId as string;
    await costoManual(s.cuenta.propietario, obra, '2026-04-05');
    await comoPropietario(
      `update activos_fijos.costos set creado_en = '2026-04-05T12:00:00Z' where activo_id = $1 and origen = 'manual'`,
      [obra],
    );
    await anularCostos(s.cuenta.propietario, obra);

    await eliminar();

    await apertura.iniciar(s);
    await apertura.reabrirCarga(s);
    const modulo = `/api/plataforma/cuentas/${s.cuenta.cuentaId}/modulos/contabilidad`;
    puentes.exigir(await entorno.soporte.delete(modulo));
    await eliminar();
  });
});
