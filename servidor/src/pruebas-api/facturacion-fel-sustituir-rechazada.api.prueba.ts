/**
 * FEL-C13: lo que queda al sustituir la factura que la SAT rechazó, en la bandeja de la SAT y en la cartera, y que se
 * puede sustituir y no apagar el módulo también después de volver al portal. Las pruebas van en orden.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { CONEXIONES } from './facturacion-fel.soporte.js';
import { MotorDePrueba, vaciarSolicitudes } from './facturacion-fel-motor.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  auditoriaDeEmitidos,
  filaDeEmitidos,
  listarEmitidos,
  RUTA_DTE_EMITIDOS,
  subirEmitidos,
  xlsDeEmitidos,
} from './soporte/escenario-de-bandeja-de-ventas.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { NIT_DEL_CLIENTE } from './soporte/escenario-de-ventas.js';
import {
  certificadaDe,
  rechazarEnLaSat,
  sustituirFactura,
  venderYCertificar,
  type VentaCertificadaEnLaSat,
} from './ventas-con-aceptacion.soporte.js';
import { trabajar } from './ventas-anular-certificada.soporte.js';
import { prepararConCertificador, type EscenarioConCertificador } from './ventas-con-certificador.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioConCertificador;
let motor: MotorDePrueba;
let nit: string;

beforeAll(async () => {
  await vaciarSolicitudes();
  e = await prepararConCertificador(entorno, 'sustituyesat');
  motor = new MotorDePrueba();
  const [conexion] = await comoPropietario<{ nit_del_emisor: string }>(
    'select nit_del_emisor from facturacion_fel.conexiones where id = $1',
    [e.conexionId],
  );
  nit = conexion!.nit_del_emisor;
});

const filaDe = ({ autorizacion, serie, numero }: Omit<VentaCertificadaEnLaSat, 'ventaId' | 'id'>) =>
  filaDeEmitidos({
    'Número de Autorización': autorizacion,
    Serie: serie,
    'Número del DTE': numero,
    'NIT del emisor': nit,
    'ID del receptor': NIT_DEL_CLIENTE,
  });

const importar = async (...facturas: Omit<VentaCertificadaEnLaSat, 'ventaId' | 'id'>[]) => {
  const respuesta = await subirEmitidos(e.cuenta.propietario, xlsDeEmitidos(facturas.map(filaDe)));
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
};

const enLaBandeja = async (autorizacion: string) =>
  (await listarEmitidos(e.cuenta.propietario, '?limite=100')).find(
    (fila) => fila.autorizacionFel.toLowerCase() === autorizacion.toLowerCase(),
  );

const cargoDe = async (ventaId: string) => {
  const [fila] = await comoPropietario<{ serie: string; numero: string; total: string }>(
    `select d.serie, d.numero, d.total::text as total from cuentas_por_cobrar.documentos d
       join cuentas_por_cobrar.ventas v on v.cargo_id = d.id where v.id = $1`,
    [ventaId],
  );
  return fila!;
};

const apagar = (modulo: string) =>
  entorno.soporte.delete(`/api/plataforma/cuentas/${e.cuenta.cuentaId}/modulos/${modulo}`);

async function exigirQueNoSeApague(motivo: string): Promise<void> {
  for (const modulo of ['facturacion-fel', 'cuentas-por-cobrar', 'libro-de-ventas']) {
    const respuesta = await apagar(modulo);
    expect(respuesta.estado, modulo).toBeGreaterThanOrEqual(400);
    expect(respuesta.cuerpo.error.mensaje, modulo).toContain(motivo);
  }
}

describe('sustituir una factura que ya estaba en la bandeja de la SAT', () => {
  it('aparta la rechazada, deja cargar los dos archivos y el cargo toma la numeración nueva', async () => {
    const venta = await venderYCertificar(e, motor, { condicion: 'credito', pagos: [] });
    await importar(venta);
    await rechazarEnLaSat(e, venta.id);

    expect((await sustituirFactura(e, venta.ventaId)).estado).toBe(200);
    await trabajar(motor);
    const sustituta = await certificadaDe(venta.ventaId);

    const rechazada = await enLaBandeja(venta.autorizacion);
    expect(rechazada).toMatchObject({ estado: 'descartado', documentoId: null, restaurable: false });
    expect(rechazada.motivoDeDescarte).toBe(
      `Rechazada por la SAT, sustituida por ${`${sustituta.serie}-${sustituta.numero}`.toUpperCase()}`,
    );
    expect(await auditoriaDeEmitidos('descartar', rechazada.id)).toHaveLength(1);
    expect(await cargoDe(venta.ventaId)).toEqual({
      serie: sustituta.serie.toUpperCase(),
      numero: sustituta.numero.toUpperCase(),
      total: '1120.00',
    });

    await importar(venta, sustituta);

    expect(await enLaBandeja(sustituta.autorizacion)).toMatchObject({ estado: 'registrado' });
    expect(await enLaBandeja(venta.autorizacion)).toMatchObject({ estado: 'descartado' });
    const restaurada = await e.cuenta.propietario.post(`${RUTA_DTE_EMITIDOS}/${rechazada.id}/restaurar`, {});
    expect(restaurada.cuerpo.error?.codigo, JSON.stringify(restaurada.cuerpo)).toBe('dte_sustituido');
    const cuadre = await e.cuenta.propietario.get(`/api/libro-de-ventas/cuadre/${HOY.slice(0, 7)}`);
    expect(cuadre.cuerpo.anuladosEnLaSat.total, JSON.stringify(cuadre.cuerpo)).toBe(0);
  });

  it('si la rechazada nunca llegó a la bandeja, la sustituta queda registrada al importarla', async () => {
    const venta = await venderYCertificar(e, motor);
    await rechazarEnLaSat(e, venta.id);
    expect((await sustituirFactura(e, venta.ventaId)).estado).toBe(200);
    await trabajar(motor);
    await importar(await certificadaDe(venta.ventaId));

    expect(await enLaBandeja((await certificadaDe(venta.ventaId)).autorizacion)).toMatchObject({
      estado: 'registrado',
    });

    // Un archivo posterior trae la rechazada como vigente: no puede quedar como pendiente de registrar.
    await importar(venta);

    expect(await enLaBandeja(venta.autorizacion)).toMatchObject({ estado: 'descartado', restaurable: false });
  });
});

describe('rechazada por la SAT después de volver al portal', () => {
  let venta: VentaCertificadaEnLaSat;

  it('no se apaga Factura electrónica, Ventas ni el Libro sin sustituirla', async () => {
    venta = await venderYCertificar(e, motor);
    const volver = await e.cuenta.propietario.post(`${CONEXIONES}/${e.conexionId}/volver-al-portal`, {});
    expect(volver.estado, JSON.stringify(volver.cuerpo)).toBe(204);
    await rechazarEnLaSat(e, venta.id);

    await exigirQueNoSeApague('rechazadas por la SAT sin sustituir');
  });

  it('se sustituye por la conexión retirada y, si el certificador falla, sigue contando hasta lograrlo', async () => {
    motor.certificador.elegirRespuesta(nit, 'rechaza');
    const primera = await sustituirFactura(e, venta.ventaId);
    expect(primera.estado, JSON.stringify(primera.cuerpo)).toBe(200);
    await trabajar(motor);
    await exigirQueNoSeApague('rechazadas por la SAT sin sustituir');

    const segunda = await sustituirFactura(e, venta.ventaId);
    expect(segunda.estado, JSON.stringify(segunda.cuerpo)).toBe(200);
    await trabajar(motor);

    expect((await certificadaDe(venta.ventaId)).id).not.toBe(venta.id);
    const apagado = await apagar('facturacion-fel');
    expect(apagado.estado, JSON.stringify(apagado.cuerpo)).toBeLessThan(300);
  });
});
