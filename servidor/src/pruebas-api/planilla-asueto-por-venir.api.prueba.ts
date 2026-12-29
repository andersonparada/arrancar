/**
 * DET-4B: aprobar una planilla que ya paga un asueto que todavía no llega avisa, pide motivo o no deja, según la empresa;
 * y ese asueto ya cuenta como usado, también después de inactivarlo. Las semanas son de 2031 para que sigan por venir.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import {
  accionesDeAsuetos,
  datosDelAsueto,
  MOTIVOS,
  prepararAsuetos,
  RUTA_DE_ASUETOS,
} from './planilla-asuetos-de-empresa.soporte.js';
import { configurar } from './planilla-cuadrillas-revision.soporte.js';
import { RUTA_DE_PLANILLAS, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import type { CuentaDePrueba } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let de: EscenarioDePlanilla;

const { enLaPlanilla, exito, asuetoDeEmpresa, calculada } = accionesDeAsuetos(() => ({ cuenta, de }));

/** Miércoles de la semana 260 desde el 2 de marzo de 2026. */
const FECHA = '2031-02-26';
const SEMANA = 260;
const regla = (valor: string) => configurar({ entorno, cuenta }, 'planilla.aprobacion.asueto_por_venir', valor);
let asuetoId: string;
let planillaId: string;

beforeAll(async () => {
  ({ cuenta, de } = await prepararAsuetos(entorno, 'Asueto por venir'));
  asuetoId = await asuetoDeEmpresa(FECHA);
  planillaId = await calculada(SEMANA, []);
}, 120_000);

describe('el asueto que todavía no llega', () => {
  it('la revisión lo dice, con cuántas personas', async () => {
    const { cuerpo } = await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${planillaId}/revision`);
    expect(cuerpo.asuetosPorVenir).toEqual([{ fecha: FECHA, personas: 1 }]);
    expect(cuerpo.reglaDeAsuetoPorVenir).toBe('avisar');
  });

  it('impide o pide motivo si la empresa lo dice; lo aprobado queda en la auditoría', async () => {
    await regla('impedir');
    const impedida = await enLaPlanilla(planillaId, 'aprobar', MOTIVOS);
    expect(impedida.cuerpo.error?.codigo, JSON.stringify(impedida.cuerpo)).toBe('asueto_por_venir_en_la_planilla');

    await regla('pedir_motivo');
    const sinMotivo = await enLaPlanilla(planillaId, 'aprobar', MOTIVOS);
    expect(sinMotivo.cuerpo.error?.codigo).toBe('motivo_de_asueto_por_venir_requerido');
    await exito(planillaId, 'aprobar', { ...MOTIVOS, motivoAsuetoPorVenir: 'Se paga antes de salir' });

    const [entrada] = await comoPropietario<{ anterior: unknown }>(
      `select anterior from core.auditoria where registro_id = $1 and anterior ? 'asuetosPorVenir'`,
      [planillaId],
    );
    expect(entrada?.anterior).toMatchObject({
      motivo: 'Se paga antes de salir',
      asuetosPorVenir: [{ fecha: FECHA, personas: [expect.any(String)] }],
    });
  }, 120_000);

  it('ya pagado, no se elimina ni se mueve, tampoco después de inactivarlo', async () => {
    const ruta = `${RUTA_DE_ASUETOS}/${asuetoId}`;
    const inactivado = await cuenta.propietario.put(ruta, { ...datosDelAsueto(FECHA), activo: false });
    expect(inactivado.estado, JSON.stringify(inactivado.cuerpo)).toBe(200);

    const movido = await cuenta.propietario.put(ruta, { ...datosDelAsueto('2031-02-27'), activo: false });
    expect(movido.cuerpo.error?.codigo, JSON.stringify(movido.cuerpo)).toBe('asueto_de_empresa_usado');
    expect((await cuenta.propietario.delete(ruta)).cuerpo.error?.codigo).toBe('asueto_de_empresa_usado');
  });
});
