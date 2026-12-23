/**
 * La causa del descarte en el mayor (INV-5d): «Ya está en los saldos iniciales» deja el puente en cero sin tocar el gasto
 * y «Es un gasto» no toca la transitoria; devolver deshace cada una. Con la base real y la contabilidad desde el inicio
 * de la empresa (1 de enero de 2026).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import {
  cambioDe,
  descartar,
  devolver,
  hechoDeLaMarca,
  registradaSinInventarios,
} from './soporte/escenario-de-causa-del-descarte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DOCUMENTOS } from './soporte/escenario-de-documentos.js';
import {
  enlazar,
  prepararHechosDeInventarios,
  type EscenarioDeHechosDeInventarios,
} from './soporte/escenario-de-hechos-de-inventarios.js';
import { comprarAntesDelInicio } from './soporte/escenario-de-puente-de-inventarios.js';
import {
  lineaDeInventario,
  registrarDocumento,
  registrarNotaDeCredito,
  RUTA_POR_RECIBIR,
} from './soporte/escenario-de-recepciones.js';

const entorno = usarEntornoApi();
let h: EscenarioDeHechosDeInventarios;

const CONTADA = 'saldos_iniciales';
const NADA = [0, 0, 0, 0];

const comprar = () => comprarAntesDelInicio(h.e, { conNota: true });

const anularCompra = (documentoId: string) =>
  h.propietario.post(`${RUTA_DOCUMENTOS}/${documentoId}/anular`, { causa: 'error_de_captura', motivo: 'Prueba' });

const documentoDeLaLinea = async (lineaId: string) =>
  (
    await comoPropietario<{ documento_id: string }>(
      'select documento_id from libro_de_compras.lineas_de_documento where id = $1',
      [lineaId],
    )
  )[0]!.documento_id;

beforeAll(async () => {
  h = await prepararHechosDeInventarios(entorno, 'causadescarte');
});

describe('factura y nota emitidas antes del inicio', () => {
  it('«Ya está en los saldos iniciales»: la transitoria recibe el costo, el puente queda en cero y el gasto no cambia', async () => {
    let compra!: Awaited<ReturnType<typeof comprar>>;
    expect(await cambioDe(h, async () => (compra = await comprar()))).toEqual([80_000, 0, 0, 0]);

    const deLaFactura = await cambioDe(h, () => descartar(h, compra.lineaId, CONTADA));
    const deLaNota = await cambioDe(h, () => descartar(h, compra.lineaDeLaNota!, CONTADA));

    expect(deLaFactura).toEqual([-100_000, 100_000, 0, 0]);
    expect(deLaNota).toEqual([20_000, -20_000, 0, 0]);
    expect(await cambioDe(h, () => devolver(h, compra.lineaDeLaNota!))).toEqual([-20_000, 20_000, 0, 0]);
    expect(await cambioDe(h, () => devolver(h, compra.lineaId))).toEqual([100_000, -100_000, 0, 0]);
    expect(await h.hechosConError()).toEqual([]);
  });

  it('«Es un gasto»: vuelve al gasto y a otros ingresos, y devolver las dos lo deshace', async () => {
    const compra = await comprar();

    const descartadas = await cambioDe(h, async () => {
      await descartar(h, compra.lineaId, 'gasto');
      await descartar(h, compra.lineaDeLaNota!, 'gasto');
    });
    const devueltas = await cambioDe(h, async () => {
      await devolver(h, compra.lineaDeLaNota!);
      await devolver(h, compra.lineaId);
    });

    expect(descartadas).toEqual([-80_000, 0, 100_000, -20_000]);
    expect(devueltas).toEqual([80_000, 0, -100_000, 20_000]);
  });

  it('devolver solo la factura avisa de la nota que sigue descartada; al cambiar de causa cuenta la última', async () => {
    const compra = await comprar();
    const total = await cambioDe(h, async () => {
      await descartar(h, compra.lineaId, CONTADA);
      await descartar(h, compra.lineaDeLaNota!, CONTADA);
      const { avisos } = await devolver(h, compra.lineaId);
      expect(avisos.join(' ')).toContain('descartada. Devuélvala también');
    });
    expect(total).toEqual([20_000, -20_000, 0, 0]);

    const otraCausa = await cambioDe(h, () => descartar(h, compra.lineaId, 'gasto'));

    expect(otraCausa).toEqual([-100_000, 0, 100_000, 0]);
  });

  it('anular la compra descartada, con cada causa, no deja ningún saldo', async () => {
    for (const causa of [CONTADA, 'gasto']) {
      const total = await cambioDe(h, async () => {
        const { lineaId } = await comprarAntesDelInicio(h.e);
        await descartar(h, lineaId, causa);
        const anulada = await anularCompra(await documentoDeLaLinea(lineaId));
        expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBeLessThan(300);
      });

      expect(total, causa).toEqual(NADA);
    }
  });

  it('avisa de la nota sin marca al descartar la factura', async () => {
    const compra = await registrarDocumento(h.e);
    await registrarNotaDeCredito(h.e, compra.documentoId, '56.00');

    const { avisos } = await descartar(h, compra.lineaIds[0]!, CONTADA);

    expect(avisos.join(' ')).toContain('sin marca de inventario');
  });
});

describe('lo que la espera y el origen del costo cambian', () => {
  const reprocesar = () => h.propietario.post('/api/contabilidad/hechos/reprocesar', {});

  it('con la compra sin contabilizar el descarte espera, y al reprocesar llega a los mismos montos', async () => {
    await comoPropietario(`delete from contabilidad.enlaces where empresa_id = $1 and rol = 'proveedores'`, [
      h.e.cuenta.empresaId,
    ]);

    const total = await cambioDe(h, async () => {
      const { lineaId } = await comprarAntesDelInicio(h.e);
      await descartar(h, lineaId, CONTADA);
      expect((await hechoDeLaMarca(lineaId))!.estado).toBe('con_error');
      await enlazar(h.propietario, 'proveedores', { cuentaId: h.cuentas.proveedores });
      await reprocesar();
      await reprocesar();
    });

    expect(total).toEqual([0, 100_000, 0, 0]);
    expect(await h.hechosConError()).toEqual([]);
  });

  it('registrada con Inventarios apagado: sale del gasto, y al devolverla pasa al puente', async () => {
    let lineaId = '';
    const registro = await cambioDe(h, async () => ({ lineaId } = await registradaSinInventarios(h)));
    expect(registro).toEqual([0, 0, 100_000, 0]);

    expect(await cambioDe(h, () => descartar(h, lineaId, CONTADA))).toEqual([0, 100_000, -100_000, 0]);
    expect(await cambioDe(h, () => devolver(h, lineaId))).toEqual([100_000, -100_000, 0, 0]);
  });

  it('esa misma línea con «Es un gasto» o sin causa no publica nada: el costo ya está en el gasto', async () => {
    const { lineaId } = await registradaSinInventarios(h);

    expect(await cambioDe(h, () => descartar(h, lineaId))).toEqual(NADA);
    expect(await hechoDeLaMarca(lineaId)).toBeUndefined();
  });
});

describe('compra posterior al inicio y quién decide la causa', () => {
  it('con la casilla va a la transitoria con su nota, y sin ella la nota rebaja el gasto', async () => {
    const posterior = async (causaDeLaNota?: string) => {
      const factura = await registrarDocumento(h.e);
      const nota = await registrarDocumento(h.e, {
        ...{ tipo: 'nota_de_credito', serie: 'N', documentoAfectadoId: factura.documentoId },
        lineas: [lineaDeInventario(h.e, '224.00')],
      });
      await descartar(h, factura.lineaIds[0]!, CONTADA);
      await descartar(h, nota.lineaIds[0]!, causaDeLaNota);
    };

    expect(await cambioDe(h, () => posterior(CONTADA))).toEqual([0, 80_000, 0, 0]);
    expect(await cambioDe(h, () => posterior())).toEqual([0, 100_000, -20_000, 0]);
  });

  it('sin causa va al gasto aunque se proponga otra; `gasto` no aplica y una nota sin marca no lleva causa', async () => {
    const factura = await registrarDocumento(h.e);
    const nota = await registrarNotaDeCredito(h.e, factura.documentoId, '56.00');
    const pedir = (lineaId: string, causa: string) =>
      h.propietario.post(`${RUTA_POR_RECIBIR}/${lineaId}/descartar`, { motivo: 'Prueba', causa });

    const conGasto = await pedir(factura.lineaIds[0]!, 'gasto');
    const enLaNota = await pedir(nota.lineaIds[0]!, CONTADA);

    for (const respuesta of [conGasto, enLaNota]) {
      expect(respuesta.estado).toBe(400);
      expect(respuesta.cuerpo.error.codigo).toBe('causa_de_descarte_no_aplica');
    }
    expect((await descartar(h, factura.lineaIds[0]!)).causa).toBeNull();
  });

  it('sin causa en la petición queda la clave: la de la empresa gana a la de la cuenta, y `ninguna` obliga', async () => {
    const clave = '/api/configuracion/inventarios.recepciones.causa_al_descartar_compra_anterior';
    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: h.e.cuenta.empresaId });
    const configurar = async (nivel: string, valor: string) =>
      expect((await entorno.soporte.put(clave, { nivel, valor })).estado).toBe(204);
    const { lineaId } = await comprarAntesDelInicio(h.e);

    await configurar('cuenta', 'gasto');
    expect((await descartar(h, lineaId)).causa).toBe('gasto');
    await devolver(h, lineaId);
    await configurar('empresa', 'ninguna');
    const sinElegir = await h.propietario.post(`${RUTA_POR_RECIBIR}/${lineaId}/descartar`, { motivo: 'Prueba' });

    expect(sinElegir.cuerpo.error.codigo).toBe('causa_de_descarte_obligatoria');
    const auditoria = await comoPropietario<{ causa: string | null }>(
      `select anterior->>'causa' as causa from core.auditoria
        where recurso = 'inventarios.recepciones' and registro_id = $1 and accion = 'descartar'`,
      [lineaId],
    );
    expect(auditoria).toEqual([{ causa: 'gasto' }]);
  });
});
