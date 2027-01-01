/**
 * D3: la venta entregada y ajustada un mes y certificada el siguiente ya está en el Libro del mes de la entrega: no
 * falta en él y cuenta en lo facturado de ese mes aunque su factura se emitiera después del corte.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { dependenciasCompartidas } from '../modulos/core/compartido/infraestructura/dependencias-compartidas.js';
import { dependenciasDelMotor } from '../modulos/facturacion-fel/composicion/motor.js';
import { MotorDePrueba } from './facturacion-fel-motor.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { configurarEmpresa, HOY } from './soporte/escenario-de-documentos.js';
import { prepararConCertificador, venderCertificada } from './ventas-con-certificador.soporte.js';

const entorno = usarEntornoApi();
const REPORTE = '/api/cuentas-por-cobrar/reportes/ventas-pendientes-de-factura';
const FIN_DEL_MES_ANTERIOR = new Date(Date.parse(`${HOY.slice(0, 7)}-01`) - 86_400_000).toISOString().slice(0, 10);
const MES_ANTERIOR = FIN_DEL_MES_ANTERIOR.slice(0, 7);
let cuenta: Awaited<ReturnType<typeof prepararConCertificador>>['cuenta'];

interface Reporte {
  totales: { clave: string; valor: string }[];
  secciones: { clave: string; filas: Record<string, string>[] }[];
}

const reporte = async (hasta: string): Promise<Reporte> => {
  const respuesta = await cuenta.propietario.get(`${REPORTE}?hasta=${hasta}`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo as Reporte;
};
const filas = ({ secciones }: Reporte, clave: string) => secciones.find((s) => s.clave === clave)?.filas ?? [];

beforeAll(async () => {
  const e = await prepararConCertificador(entorno, 'certificadatarde');
  cuenta = e.cuenta;
  const venta = await venderCertificada(e);
  expect(venta.estado, JSON.stringify(venta.cuerpo)).toBe(201);
  const id = (venta.cuerpo as { id: string }).id;
  await comoPropietario('update cuentas_por_cobrar.ventas set fecha = $2, fecha_de_entrega = $2 where id = $1', [
    id,
    `${MES_ANTERIOR}-15`,
  ]);
  await comoPropietario(
    `insert into cuentas_por_cobrar.ajustes_sin_factura (empresa_id, venta_id, fecha)
     select empresa_id, id, $2 from cuentas_por_cobrar.ventas where id = $1`,
    [id, FIN_DEL_MES_ANTERIOR],
  );
  const motor = new MotorDePrueba();
  const { dueno } = dependenciasDelMotor(dependenciasCompartidas(), () => undefined);
  await motor.vuelta({ dueno });
  await motor.vuelta({ dueno });
});

describe('la venta certificada el mes siguiente', () => {
  it('a fin del mes de la entrega no falta en el Libro y dice con qué factura', async () => {
    const alCierre = await reporte(FIN_DEL_MES_ANTERIOR);

    expect(alCierre.totales).toMatchObject([
      { clave: 'iva', valor: '120.00' },
      { clave: 'falta', valor: '0.00' },
    ]);
    const [fila] = filas(alCierre, 'ventas');
    expect(fila?.estado).toMatch(/^Facturada después: .+ del /);
    expect(fila).toMatchObject({ fechaDeLaFactura: HOY });
    expect(fila?.mesDelImpuesto).toContain(MES_ANTERIOR.slice(0, 4));
    expect(filas(await reporte(HOY), 'ventas')).toEqual([]);
  });

  it('cuenta en lo facturado del mes de la entrega, a fin de mes y a medio mes', async () => {
    await configurarEmpresa(cuenta, { regimenIva: 'pequeno_contribuyente' });
    const facturado = async (hasta: string) => filas(await reporte(hasta), 'resumen')[0]?.monto;

    expect(await facturado(FIN_DEL_MES_ANTERIOR)).toBe('1120.00');
    expect(await facturado(`${MES_ANTERIOR}-20`)).toBe('1120.00');
    expect(await facturado(`${MES_ANTERIOR}-10`)).toBe('0.00');
  });
});
