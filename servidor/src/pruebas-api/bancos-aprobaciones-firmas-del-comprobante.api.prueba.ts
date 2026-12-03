/**
 * AB-6 (A-6): las firmas del comprobante de egreso de un cheque. Con solicitud: elaboró el solicitante y autorizó cada
 * aprobador; sin solicitud, autorizó queda en blanco. Una sola empresa para todo el archivo.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  RUTA,
  cuerpos,
  prepararResolucion,
  solicitar,
  type EscenarioDeResolucion,
} from './soporte/resolver-solicitudes.js';

const entorno = usarEntornoApi();
let s: EscenarioDeResolucion;

beforeAll(async () => {
  s = await prepararResolucion(entorno, 'abfirmas');
  const plantilla = await s.e.propietario.patch(`/api/bancos/chequeras/${s.e.chequeraId}/formato`, {
    formatoDeChequeId: null,
    plantillaDeCheque: 'cheque_suelto',
  });
  expect(plantilla.estado, JSON.stringify(plantilla.cuerpo)).toBe(200);
});

/** Las firmas del comprobante del cheque que creó el movimiento. */
async function firmasDelCheque(movimientoId: string) {
  const [cheque] = await comoPropietario<{ id: string }>('select id from bancos.cheques where movimiento_id = $1', [
    movimientoId,
  ]);
  const vista = await s.e.propietario.get(`/api/bancos/cheques/impresion?ids=${cheque!.id}`);
  expect(vista.estado, JSON.stringify(vista.cuerpo)).toBe(200);
  const [impreso] = vista.cuerpo.cheques;
  return {
    firmas: impreso.comprobante.firmas as Array<{ rotulo: string; nombre: string | null }>,
    leyenda: impreso.comprobante.leyenda as string,
  };
}

const nombresDe = (firmas: Array<{ rotulo: string; nombre: string | null }>, rotulo: string) =>
  firmas.filter((f) => f.rotulo === rotulo).map((f) => f.nombre);

describe('las firmas del comprobante de un cheque aprobado', () => {
  it('con un aprobador: elaboró el solicitante, autorizó el aprobador y la leyenda aclara lo del banco', async () => {
    const id = await solicitar(s, cuerpos(s).cheque({ monto: '250.00', beneficiario: 'Firma uno' }));
    const aprobada = await s.aprobador.post(`${RUTA}/${id}/aprobar`);
    expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);

    const { firmas, leyenda } = await firmasDelCheque(aprobada.cuerpo.movimientoId);

    expect(nombresDe(firmas, 'Elaboró')).toEqual(['Dueño Cheques abfirmas']);
    expect(nombresDe(firmas, 'Autorizó')).toEqual(['Primer Aprobador abfirmas']);
    expect(leyenda).toContain('no sustituye las firmas registradas en el banco');
  });

  it('con dos aprobadores hay una firma de autorización por cada uno, en el orden en que aprobaron', async () => {
    const id = await solicitar(s, cuerpos(s).cheque({ monto: '1000.00', beneficiario: 'Firma dos' }));
    await s.otroAprobador.post(`${RUTA}/${id}/aprobar`);
    const aprobada = await s.aprobador.post(`${RUTA}/${id}/aprobar`);
    expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);

    const { firmas } = await firmasDelCheque(aprobada.cuerpo.movimientoId);

    expect(nombresDe(firmas, 'Autorizó')).toEqual(['Segundo Aprobador abfirmas', 'Primer Aprobador abfirmas']);
  });

  it('un cheque sin solicitud deja «Autorizó» en blanco para firmar a mano y no lleva la aclaración', async () => {
    const { movimientoId } = await s.e.emitir(30, { monto: '5.00' });

    const { firmas, leyenda } = await firmasDelCheque(movimientoId);

    expect(nombresDe(firmas, 'Autorizó')).toEqual([null]);
    expect(nombresDe(firmas, 'Elaboró')[0]).toBeTruthy();
    expect(leyenda).not.toContain('no sustituye');
  });
});
