/**
 * PL-EMB-1 (§43.3 c): la devolución registrada que todavía no sale (por pagar, o esperando que se apruebe su planilla) sigue
 * siendo dinero en la empresa. Con toda la devolución registrada, una sola persona no cambia la orden que la frena.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { terminarConAutorizacion } from './soporte/devolucion-de-embargo.js';
import { RUTA_DE_DESCUENTOS, crearDescuento, embargoDe } from './planilla-descuentos.soporte.js';
import { crearPlanillaDeLaSemana } from './planilla-planillas.soporte.js';
import {
  aprobar,
  autorizarDevolver,
  calcular,
  codigoDe,
  prepararEmbargoRetenido,
  reintegrarEmbargo,
  type EmbargoRetenido,
} from './planilla-embargos-reintegro.soporte.js';
import { avisosDe, herramientasDe, oficioCompleto } from './planilla-embargos-correcciones.soporte.js';

const entorno = usarEntornoApi();

/** La semana del escenario que cubre hoy: ahí entra la novedad de una devolución recién registrada. */
const SEMANA_DE_HOY = Math.floor((Date.now() - Date.UTC(2026, 2, 2, 6)) / (7 * 86_400_000));

const POSTERIORES = {
  clase: 'embargo_alimentos',
  expediente: '01234-2026-00011',
  fechaDeNotificacion: '2026-04-06',
  fechaDeInicio: '2026-04-06',
};
const FRENAN = {
  inicioSegunElOficio: 'fecha',
  rigeDesde: '2026-03-01',
  alcanzaLoRetenido: 'si',
  traeAtrasos: 'no_esta_claro',
};
const SOLTARIAN = { rigeDesde: '2026-04-01', alcanzaLoRetenido: 'no', traeAtrasos: 'no_los_ordena' };
const CORRIDAS = { fechaDeNotificacion: '2026-06-01', fechaDeInicio: '2026-06-01' };
const COMUN = { expediente: '01234-2026-00008' };

interface Frenada {
  base: EmbargoRetenido;
  uso: ReturnType<typeof herramientasDe>;
  reintegroId: string;
  posteriores: string;
  comun: string;
}

const crear = async (base: EmbargoRetenido, cambios: Record<string, unknown>) =>
  (await crearDescuento(base.cuenta.propietario, embargoDe(base.escenario, cambios))).id;

/** Alimentos levantados, toda su retención registrada como devolución y, después, otras dos órdenes que la frenan. */
async function devolucionFrenada(nombre: string, forma: 'por_banco' | 'en_planilla'): Promise<Frenada> {
  const base = await prepararEmbargoRetenido(entorno, nombre, { clase: 'embargo_alimentos' });
  const porBancos = forma === 'por_banco' ? 'por_bancos' : 'en_planilla';
  await base.configurar('planilla.descuentos.forma_de_reintegro', porBancos);
  await terminarConAutorizacion({ solicita: base.cuenta.propietario, autoriza: base.autorizador }, base.embargoId);
  await autorizarDevolver(base, '100.00');
  const registrado = await reintegrarEmbargo(base, { monto: '100.00', ...(forma === 'por_banco' && { forma }) });
  expect(registrado.estado, JSON.stringify(registrado.cuerpo)).toBe(201);
  const posteriores = await crear(base, { ...POSTERIORES, ...FRENAN });
  const comun = await crear(base, COMUN);
  return { base, uso: herramientasDe(base), reintegroId: registrado.cuerpo.id as string, posteriores, comun };
}

function nadieLaSueltaSolo(frenada: () => Frenada): void {
  const pendientesDe = async (id: string) => (await frenada().uso.pendientes(id)).map((s) => s.tipo).sort();
  const corregir = (id: string, orden: Record<string, unknown>) =>
    frenada().base.cuenta.propietario.put(
      `${RUTA_DE_DESCUENTOS}/${id}`,
      embargoDe(frenada().base.escenario, { ...orden, ...CORRIDAS }),
    );

  it('el alcance y los atrasos quedan por autorizar', async () => {
    const { uso, posteriores } = frenada();
    const cambio = oficioCompleto({ ...POSTERIORES, ...FRENAN, ...SOLTARIAN });

    const pedido = await uso.cambiar(posteriores, 'oficio', cambio);

    expect(avisosDe(pedido), JSON.stringify(pedido.cuerpo)).toContain('queda_por_autorizar');
    expect(await pendientesDe(posteriores)).toEqual(['corregir_alcance', 'corregir_alimentos_atrasados']);
  });

  it('las dos fechas también, de alimentos o de un común', async () => {
    const { posteriores, comun } = frenada();

    expect(avisosDe(await corregir(posteriores, { ...POSTERIORES, ...FRENAN }))).toContain('queda_por_autorizar');
    expect(avisosDe(await corregir(comun, COMUN))).toContain('queda_por_autorizar');
    expect(await pendientesDe(posteriores)).toContain('corregir_recepcion');
    expect(await pendientesDe(comun)).toEqual(['corregir_lo_que_pide', 'corregir_recepcion']);
  });

  it('tampoco por SQL', async () => {
    const { uso, posteriores, comun } = frenada();
    for (const asignacion of ["rige_desde = '2026-04-01'", "trae_atrasos = 'no_los_ordena'"]) {
      await expect(uso.escribir('ordenes_de_embargo', posteriores, asignacion)).rejects.toThrow(
        /datos_de_alimentos_sin_autorizar/,
      );
    }
    for (const asignacion of ["fecha_de_inicio = '2026-06-01'", "fecha_de_notificacion = '2026-06-01'"]) {
      for (const id of [posteriores, comun]) {
        await expect(uso.escribir('descuentos_programados', id, asignacion)).rejects.toThrow(/cambio_sin_autorizar/);
      }
    }
  });
}

describe('con toda la devolución por pagar en Bancos', () => {
  let frenada: Frenada;
  beforeAll(async () => {
    frenada = await devolucionFrenada('Sin salir por banco', 'por_banco');
  });

  nadieLaSueltaSolo(() => frenada);

  it('y pagarla sigue rechazado', async () => {
    const { base, reintegroId } = frenada;

    const pagado = await base.cuenta.propietario.post(
      `${RUTA_DE_DESCUENTOS}/${base.embargoId}/reintegros/${reintegroId}/pagar`,
      { forma: 'transferencia', cuentaBancariaId: base.cuentaBancariaId },
    );

    expect(codigoDe(pagado), JSON.stringify(pagado.cuerpo)).toBe('autorizacion_desactualizada');
  });
});

describe('con toda la devolución en una planilla sin aprobar', () => {
  let frenada: Frenada;
  let planillaId: string;
  beforeAll(async () => {
    frenada = await devolucionFrenada('Sin salir en planilla', 'en_planilla');
    const { cuenta, escenario } = frenada.base;
    planillaId = (await crearPlanillaDeLaSemana(cuenta, escenario, SEMANA_DE_HOY)).id;
  });

  nadieLaSueltaSolo(() => frenada);

  it('y aprobarla sigue rechazado', async () => {
    await calcular(frenada.base, planillaId);
    const rechazo = await aprobar(frenada.base, planillaId);

    expect(codigoDe(rechazo), JSON.stringify(rechazo.cuerpo)).toBe('planilla_con_descuentos_por_revisar');
  });
});
