/**
 * CXC-1s (§24.10-L1): con la cartera apagada una factura a crédito queda en «Clientes sin auxiliar»; al encenderla, la
 * bandeja la ingresa por su saldo como cargo (y los saldos a favor como abonos), Libro de ventas escribe la baja y el
 * documento pasa a tener destino: sus notas, anulaciones y retenciones llegan a la cartera.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { documentoDeVentaDePrueba, RUTA_DOCUMENTOS_DE_VENTA as RUTA_LIBRO } from './soporte/escenario-de-ventas.js';
import { BANDEJA, porCobrar, RUTA, usarEscenarioSinAuxiliar } from './soporte/escenario-sin-auxiliar.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const s = usarEscenarioSinAuxiliar('carterasinaux');
const { facturar, deLaBandeja, ingresar, enCartera, anular, propietario, cartera } = s;

beforeAll(s.preparar);

describe('bandeja «Por cobrar sin cartera»', () => {
  it('ingresa la factura por su saldo como cargo, da la baja y no la deja ingresar dos veces', async () => {
    const id = await facturar('1', [porCobrar('1000.00'), { clase: 'valores_por_depositar', monto: '120.00' }]);
    expect(await deLaBandeja(id)).toEqual([
      expect.objectContaining({
        clase: 'por_cobrar_sin_cartera',
        total: '1120.00',
        saldo: '1000.00',
        clienteNombre: 'Distribuidora Quiroa',
        impedimento: null,
      }),
    ]);

    const respuesta = await ingresar(id);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(await enCartera(id)).toEqual([
      expect.objectContaining({ origen: 'sin_auxiliar', clase: 'cargo', total: '1000.00', saldo: '1000.00' }),
    ]);
    expect(await deLaBandeja(id)).toEqual([]);
    expect((await ingresar(id)).cuerpo.error.codigo).toBe('sin_saldo_sin_cartera');
    const bajas = await comoPropietario(
      'select monto, clase, forma from libro_de_ventas.bajas_sin_cartera where documento_id = $1',
      [id],
    );
    expect(bajas).toEqual([{ monto: '1000.00', clase: 'por_cobrar_sin_cartera', forma: 'ingreso_a_cartera' }]);
    const auditoria = await comoPropietario(
      "select 1 from core.auditoria where recurso = 'cuentas-por-cobrar.documentos' and accion = 'crear' and cuenta_id = $1",
      [s.escenario().cuenta.cuentaId],
    );
    expect(auditoria.length).toBeGreaterThan(0);
  });

  it('con la cartera apagada no ingresa nada', async () => {
    const id = await facturar('2', [porCobrar('1120.00')]);
    await cartera(false);

    const respuesta = await ingresar(id);

    expect(respuesta.cuerpo.error.codigo).toBe('cartera_no_disponible');
    await cartera(true);
    expect(await enCartera(id)).toEqual([]);
  });

  it('la nota sobre una factura ingresada llega a la cartera y baja el cargo', async () => {
    const factura = await facturar('3', [porCobrar('1120.00')]);
    await ingresar(factura);

    const nota = await propietario().post(
      RUTA_LIBRO,
      documentoDeVentaDePrueba(s.escenario(), {
        tipo: 'nota_de_credito',
        serie: 'SC',
        numero: 'N3',
        documentoAfectadoId: factura,
        lineas: [{ conceptoDeIngresoId: s.escenario().conceptoId, total: '112.00' }],
      }),
    );

    expect(nota.estado, JSON.stringify(nota.cuerpo)).toBe(201);
    expect(await enCartera(factura)).toEqual([expect.objectContaining({ saldo: '1008.00' })]);
  });

  it('el saldo a favor de una factura anulada entra como abono libre', async () => {
    const id = await facturar('4', [{ clase: 'valores_por_depositar', monto: '1120.00' }]);
    expect((await anular(id, { liquidacion: { destinoDelDinero: 'saldo_a_favor' } })).estado).toBe(200);

    expect(await deLaBandeja(id)).toEqual([
      expect.objectContaining({ clase: 'saldo_a_favor_sin_cartera', saldo: '1120.00' }),
    ]);
    const respuesta = await ingresar(id, 'saldo_a_favor_sin_cartera');

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(await enCartera(id)).toEqual([
      expect.objectContaining({ origen: 'sin_auxiliar', clase: 'abono', vencimiento: null, saldo: '1120.00' }),
    ]);
    expect(await deLaBandeja(id)).toEqual([]);
  });

  it('al anular en el libro una factura ingresada se anula su cargo', async () => {
    const id = await facturar('5', [porCobrar('1120.00')]);
    await ingresar(id);

    const respuesta = await anular(id);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(await enCartera(id)).toEqual([expect.objectContaining({ estado: 'anulado' })]);
  });

  it('pide su propio permiso', async () => {
    const lector = await crearUsuarioConPermisos(s.entorno, s.escenario().cuenta, {
      nombres: 'Lectora',
      apellidos: 'De cartera',
      permisos: ['cuentas-por-cobrar.documentos.ver'],
    });

    expect((await lector.get(BANDEJA)).estado).toBe(403);
    expect((await lector.post(`${BANDEJA}/ingresar`, { documentos: [] })).estado).toBeGreaterThanOrEqual(400);
  });

  it('una retención anterior al ingreso ya rebajó el saldo y la cartera no la vuelve a descontar; una posterior sí', async () => {
    const id = await facturar('6', [porCobrar('1120.00')]);
    const informar = (regla: string) =>
      propietario().post('/api/libro-de-ventas/retenciones', {
        documentoId: id,
        regla,
        base: '1000.00',
        monto: '100.00',
      });
    const anterior = await informar('iva_sector_publico');
    expect(anterior.estado, JSON.stringify(anterior.cuerpo)).toBe(201);
    expect(await deLaBandeja(id)).toEqual([expect.objectContaining({ saldo: '1020.00' })]);
    await ingresar(id);
    const posterior = await informar('isr_opcional_simplificado');
    const cobrar = (retencionId: string) =>
      propietario().post(`${RUTA}/cobros`, {
        clienteId: s.escenario().clienteId,
        forma: 'solo_retenciones',
        monto: '0.00',
        fecha: HOY,
        retenciones: [{ retencionId }],
      });

    const repetida = await cobrar(anterior.cuerpo.resultado.id);
    const nueva = await cobrar(posterior.cuerpo.resultado.id);

    expect(repetida.cuerpo.error.codigo).toBe('retencion_no_disponible');
    expect(nueva.estado, JSON.stringify(nueva.cuerpo)).toBe(201);
    expect(await enCartera(id)).toEqual([expect.objectContaining({ saldo: '920.00' })]);
  });

  it('si el cargo ingresado ya se había cobrado y la factura se anula, lo cobrado queda a favor', async () => {
    const id = await facturar('7', [porCobrar('1120.00')]);
    await ingresar(id);
    const [cargo] = await enCartera(id);
    const cobro = await s.cobrar(cargo.id, '500.00');

    const respuesta = await anular(id);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(await enCartera(id)).toEqual([expect.objectContaining({ estado: 'anulado' })]);
    const despues = await propietario().get(`${RUTA}/cobros/${cobro.id}`);
    expect(despues.cuerpo.saldoAFavor).toBe('500.00');
  });
});
