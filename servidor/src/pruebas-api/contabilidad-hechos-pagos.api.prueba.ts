import { beforeAll, describe, expect, it } from 'vitest';
import { anularPago } from './soporte/cuentas-por-pagar-pagos-cambios.js';
import { EscenarioDePagos } from './soporte/cuentas-por-pagar-pagar.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { consultar, haceDias } from './soporte/escenario-de-documentos.js';
import {
  enlazarRol,
  iniciarContabilidad,
  MODULOS_DE_HECHOS,
  RUTA_DE_PARTIDAS,
} from './soporte/escenario-de-hechos-api.js';

const entorno = usarEntornoApi();
const ORIGEN_DE_PAGOS = 'cuentas-por-pagar.pagos';
let e: EscenarioDePagos;
let cuentaDelBanco: string;

const partidasDe = async (origenModulo: string, origenDocumentoId: string) =>
  (await e.propietario().get(`${RUTA_DE_PARTIDAS}?origenModulo=${origenModulo}&origenDocumentoId=${origenDocumentoId}`))
    .cuerpo.elementos;

beforeAll(async () => {
  e = await EscenarioDePagos.conModulos({
    entorno,
    usuario: 'hechospagos',
    fiscal: { agenteDeRetencionIva: 'contribuyente_especial', esAgenteDeRetencionIsr: true },
    modulos: MODULOS_DE_HECHOS,
  });
  const { escenario } = e.mundo;
  await iniciarContabilidad(escenario, haceDias(30));
  const banco = await escenario.cuenta.propietario.post('/api/contabilidad/cuentas', {
    codigo: '1.4',
    nombre: 'Banco de pagos',
    esDeDetalle: true,
    naturaleza: 'deudora',
    tipo: 'balance',
    rubro: 'efectivo',
    claseDeFlujo: 'efectivo',
  });
  cuentaDelBanco = banco.cuerpo.id;
  await enlazarRol(escenario, { rol: 'cuenta_bancaria', llave: e.cuentaBancariaId, cuentaId: cuentaDelBanco });
});

describe('contabilizar los pagos de Cuentas por pagar', () => {
  it('un cheque baja Proveedores y sale del banco; anularlo a la antigua cancela su partida', async () => {
    const { proveedor, cargo } = await e.proveedorConCargo();
    const pago = (await e.pagar(e.cheque(proveedor.proveedorId, [{ cargoId: cargo, monto: '1120.00' }]))).cuerpo;

    const [partida] = await partidasDe(ORIGEN_DE_PAGOS, pago.id);
    const ficha = (await e.propietario().get(`${RUTA_DE_PARTIDAS}/${partida.id}`)).cuerpo;

    expect(ficha).toMatchObject({ tipo: 'automatica', estado: 'contabilizada', total: '1120.00' });
    expect(
      ficha.lineas.map((l: { cuentaCodigo: string; debe: string; haber: string }) => [l.cuentaCodigo, l.debe, l.haber]),
    ).toEqual([
      ['1.1', '1120.00', '0.00'],
      ['1.4', '0.00', '1120.00'],
    ]);
    const [linea] = await consultar<{ cuenta_bancaria_id: string }>(
      'select cuenta_bancaria_id from contabilidad.lineas_de_partida where partida_id = $1 and haber > 0',
      [partida.id],
    );
    expect(linea!.cuenta_bancaria_id).toBe(e.cuentaBancariaId);

    const anulado = await anularPago(e.propietario(), pago.id, { motivo: 'Se emitió por error' });

    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    expect((await e.propietario().get(`${RUTA_DE_PARTIDAS}/${partida.id}`)).cuerpo.estado).toBe('anulada');
  });

  it('autorizar el documento no lleva partida y queda como hecho sin partida', async () => {
    const proveedor = await e.mundo.unProveedor();
    await e.cargoAutorizado(proveedor);

    const hechos = (await e.propietario().get('/api/contabilidad/hechos?estado=sin_partida')).cuerpo;

    expect(hechos.elementos.map((h: { nombre: string }) => h.nombre)).toContain(
      'cuentas-por-pagar.documento_autorizado',
    );
  });
});
