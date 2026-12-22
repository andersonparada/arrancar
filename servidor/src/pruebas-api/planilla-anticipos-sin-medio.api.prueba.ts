/**
 * Anticipo registrado sin medio de pago (`docs/modulos/diseno-planilla.md` §34.1, decisión 2): con cualquier valor de
 * `planilla.anticipos.separacion_de_funciones` queda «por pagar»; no se descuenta antes del pago (CT arts. 62, 99 y 100) y el
 * plan de descuento empieza con la fecha del pago; lo paga otra persona con acceso y la constancia se toma entonces.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { auditoriaDe } from './soporte/ordenes-de-bancos.js';
import { PERMISOS_BASE_DE_DESCUENTOS, planillaConDias, recibosDe } from './planilla-descuentos.soporte.js';
import { fijarVariableDePlanilla } from './planilla-pagos.soporte.js';
import {
  RUTA_DE_PLANILLAS,
  prepararPlanilla,
  semana as semanaDe,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';

const entorno = usarEntornoApi();
const VARIABLE = 'planilla.anticipos.separacion_de_funciones';
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let quienPaga: ClienteApi;
let semana = 0;

beforeAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de anticipos sin medio'`, []);
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: 'Acuerdo de anticipos sin medio',
  });
  if (cifra.estado !== 201) throw new Error(`Cifra: ${cifra.estado} ${JSON.stringify(cifra.cuerpo)}`);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Anticipos sin medio',
    usuario: 'propietarioanticiposinmedio',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta, { jornalDelPuesto: '300' });
  quienPaga = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Quien',
    apellidos: 'Paga',
    permisos: [
      ...PERMISOS_BASE_DE_DESCUENTOS,
      'planilla.descuentos.ver',
      'planilla.montos.ver',
      'planilla.anticipos.pagar',
    ],
  });
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de anticipos sin medio'`, []);
});

const registrarSinMedio = (cambios: Record<string, unknown> = {}) =>
  cuenta.propietario.post('/api/planilla/anticipos', {
    trabajadorId: escenario.trabajadorId,
    monto: '100.00',
    cuota: '100.00',
    autorizacionEscrita: true,
    fecha: semanaDe(0).desde,
    ...cambios,
  });

const montoDelAnticipo = async (planillaId: string, descuentoId: string) => {
  const calculo = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});
  if (calculo.estado !== 200) throw new Error(JSON.stringify(calculo.cuerpo));
  const recibos = await recibosDe(cuenta.propietario, planillaId);
  return recibos[0]!.lineas.find((linea) => linea.descuentoProgramadoId === descuentoId)?.monto;
};

describe('registrar sin medio de pago', () => {
  it.each(['avisar', 'bloquear', null] as const)(
    'con la variable en %s queda por pagar, sin descuento ni asiento, y lo paga otra persona con la fecha del pago',
    async (valor) => {
      await fijarVariableDePlanilla(entorno, cuenta.empresaId, { clave: VARIABLE, valor });
      const antes = semana++;
      const despues = semana++;
      const primera = await planillaConDias(cuenta, { escenario, semana: antes });
      const segunda = await planillaConDias(cuenta, { escenario, semana: despues });

      const registrado = await registrarSinMedio({ fecha: semanaDe(antes).desde });

      expect(registrado.estado, JSON.stringify(registrado.cuerpo)).toBe(201);
      expect(registrado.cuerpo.descuento).toMatchObject({ estado: 'por_pagar', movimientoId: null, formaDePago: null });
      expect(registrado.cuerpo.advertencias).toEqual([]);
      const id = registrado.cuerpo.descuento.id as string;
      expect(await montoDelAnticipo(primera, id)).toBeUndefined();

      const propio = await cuenta.propietario.post(`/api/planilla/anticipos/${id}/pagar`, {
        forma: 'efectivo_sin_banco',
        constancia: 'firma',
        pagador: 'Caja de la finca',
      });
      expect(propio.cuerpo.error.codigo).toBe('quien_registro_no_paga_el_anticipo');
      const fecha = semanaDe(despues).desde;
      const pagado = await quienPaga.post(`/api/planilla/anticipos/${id}/pagar`, {
        forma: 'efectivo_sin_banco',
        constancia: 'firma',
        pagador: 'Caja de la finca',
        fecha,
      });
      expect(pagado.estado, JSON.stringify(pagado.cuerpo)).toBe(200);
      expect(pagado.cuerpo.descuento).toMatchObject({ estado: 'vigente', fechaDeInicio: fecha });
      expect(await montoDelAnticipo(primera, id)).toBeUndefined();
      expect(await montoDelAnticipo(segunda, id)).toBe('100.00');
      expect((await auditoriaDe(id)).map((fila) => fila.accion)).toEqual(['crear', 'pagar']);
    },
  );

  it('un anticipo sin medio se anula libremente mientras está por pagar', async () => {
    const registrado = await registrarSinMedio();

    const anulado = await cuenta.propietario.post(`/api/planilla/descuentos/${registrado.cuerpo.descuento.id}/anular`, {
      motivo: 'Se registró por error',
    });

    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    expect(anulado.cuerpo.estado).toBe('anulado');
  });

  it('con medio de pago el comportamiento no cambia: con avisar se paga en el acto', async () => {
    await fijarVariableDePlanilla(entorno, cuenta.empresaId, { clave: VARIABLE, valor: 'avisar' });

    const registrado = await registrarSinMedio({
      forma: 'efectivo_sin_banco',
      constancia: 'firma',
      pagador: 'Caja de la finca',
    });

    expect(registrado.cuerpo.descuento.estado).toBe('vigente');
    expect(registrado.cuerpo.advertencias.map((a: { codigo: string }) => a.codigo)).toEqual(['registra_y_paga']);
  });
});
