/**
 * CXC-1s: el evento del cobro lleva en cada aplicación y en cada retención la fecha desde la que cuenta en Clientes, la
 * misma que la cartera guarda; si no, el mayor de Clientes no cuadra con la cartera al cierre.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { EventosDominio } from '../modulos/core/eventos/bus-eventos.js';
import { busEventos } from '../modulos/core/eventos/bus-eventos.js';
import '../modulos/core/contratos/cuentas-por-cobrar.contratos.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { haceDias, HOY } from './soporte/escenario-de-documentos.js';
import { porCobrar, usarEscenarioSinAuxiliar } from './soporte/escenario-sin-auxiliar.js';

const s = usarEscenarioSinAuxiliar('sinauxevento');
const { facturar, ingresar, enCartera, propietario, registrar } = s;
const EMISION = haceDias(20);
const PAGO = haceDias(10);
const cobros: EventosDominio['cuentas-por-cobrar.cobro_registrado'][] = [];

beforeAll(async () => {
  await s.preparar();
  busEventos.suscribir('cuentas-por-cobrar.cobro_registrado', (datos) => void cobros.push(datos));
});

async function ingresada(numero: string) {
  const id = await facturar(numero, [porCobrar('1120.00')], { fechaEmision: EMISION });
  await ingresar(id);
  const [cargo] = await enCartera(id);
  return { id, cargoId: cargo.id as string };
}
async function normal(numero: string) {
  const respuesta = await registrar(numero, { fechaEmision: EMISION });
  const [cargo] = await enCartera(respuesta.cuerpo.documento.id);
  return cargo.id as string;
}
const eventoDe = (cobroId: string) => cobros.find((c) => c.cobroId === cobroId)!;
const fechasGuardadas = async (cobroId: string) =>
  (
    await comoPropietario<{ fecha: string }>(
      'select fecha::text from cuentas_por_cobrar.aplicaciones_de_cobros where cobro_id = $1',
      [cobroId],
    )
  ).map(({ fecha }) => fecha);

describe('fechas del evento del cobro', () => {
  it('lo ingresado cobrado antes: el cobro con su fecha, la aplicación y la retención desde el ingreso', async () => {
    const { id, cargoId } = await ingresada('E1');
    const retencion = await propietario().post('/api/libro-de-ventas/retenciones', {
      documentoId: id,
      regla: 'iva_sector_publico',
      base: '1000.00',
      monto: '100.00',
    });

    const cobro = await s.cobrar(cargoId, '1020.00', {
      fecha: PAGO,
      retenciones: [{ retencionId: retencion.cuerpo.resultado.id }],
    });

    const evento = eventoDe(cobro.id);
    expect(evento.fecha).toBe(PAGO);
    expect(evento.aplicaciones).toEqual([{ cargoId, montoCentavos: 102000, fecha: HOY }]);
    expect(evento.retenciones).toEqual([expect.objectContaining({ cargoId, fecha: HOY })]);
    expect(await fechasGuardadas(cobro.id)).toEqual([HOY]);
  });

  it('un cargo normal y uno ingresado llevan cada uno su fecha; los normales, la del cobro', async () => {
    const comun = await normal('E2');
    const { cargoId } = await ingresada('E3');

    const mixto = await s.cobrar(comun, '200.00', {
      fecha: PAGO,
      aplicaciones: [
        { cargoId: comun, monto: '100.00' },
        { cargoId, monto: '100.00' },
      ],
    });
    const solo = await s.cobrar(comun, '50.00', { fecha: PAGO });

    const fechaDe = (id: string) => eventoDe(mixto.id).aplicaciones.find((a) => a.cargoId === id)?.fecha;
    expect([fechaDe(comun), fechaDe(cargoId)]).toEqual([PAGO, HOY]);
    expect(eventoDe(solo.id).aplicaciones.map((a) => a.fecha)).toEqual([PAGO]);
  });
});
