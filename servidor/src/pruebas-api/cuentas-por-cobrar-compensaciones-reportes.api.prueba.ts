/** COMP-2: «Compensaciones por período», su Excel y las compensaciones en el reporte de bancarización (R9). */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { EscenarioDeCompensaciones, exito, RUTA_DE_COMPENSACIONES } from './soporte/escenario-de-compensaciones.js';

const REPORTE = `${RUTA_DE_COMPENSACIONES}/reporte`;
const R9 = '/api/cuentas-por-pagar/reportes/bancarizacion';
const entorno = usarEntornoApi();
let e: EscenarioDeCompensaciones;

beforeAll(async () => {
  e = await EscenarioDeCompensaciones.preparar(entorno, 'compensarreportes');
});

async function compensar(monto: string, cambios: Record<string, unknown> = {}) {
  const [cobrar, pagar] = [await e.porCobrar(monto), await e.porPagar(monto)];
  return exito(await e.compensar(e.cuerpo([[cobrar, monto]], [[pagar, monto]], cambios)), 201);
}

describe('los reportes', () => {
  it('lista las del período, suma solo las vigentes y sale a Excel', async () => {
    const vigente = await compensar('1120.00');
    const anulada = await compensar('560.00');
    exito(await e.anular(anulada.id));
    const reporte = exito(await e.propietario.get(REPORTE));
    expect(reporte.filas.map((f: { id: string }) => f.id).sort()).toEqual([vigente.id, anulada.id].sort());
    expect(reporte.total).toBe('1120.00');
    const excel = await e.propietario.get(`${REPORTE}/exportar`);
    expect(excel.estado).toBe(200);
  });

  it('R9 trae la que no tiene escritura en su propia columna, y no la que sí la tiene', async () => {
    const sin = await compensar('33600.00');
    await compensar('31360.00', {
      tipoDeRespaldo: 'escritura_publica',
      numeroDeRespaldo: '15',
      fechaDeRespaldo: HOY,
    });
    const reporte = exito(await e.propietario.get(R9));
    const compensados = reporte.compensaciones.map((c: { referencia: string }) => c.referencia);
    expect(compensados).toContain(sin.numero);
    expect(reporte.compensaciones.map((c: { compensado: string }) => c.compensado)).not.toContain('31360.00');
    expect(reporte.meses).toEqual([]);
    expect(reporte.leyendas.join(' ')).toContain('Compensar no es pagar por banco');
    expect((await e.propietario.get(`${R9}/exportar`)).estado).toBe(200);
  });
});
