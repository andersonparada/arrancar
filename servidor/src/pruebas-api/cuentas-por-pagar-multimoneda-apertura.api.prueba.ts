/**
 * MM-C2: lo que Cuentas por pagar le responde a Contabilidad (`contabilidad.saldos_de_auxiliares`) va en quetzales: un
 * saldo inicial en dólares entra a la apertura al tipo del corte, con sus retenciones por practicar.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import '../modulos/core/contratos/contabilidad.contratos.js';
import '../modulos/core/contratos/cuentas-por-pagar.contratos.js';
import { dependenciasCompartidas } from '../modulos/core/compartido/infraestructura/dependencias-compartidas.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { MODULOS_DE_CUENTAS_POR_PAGAR } from './soporte/cuentas-por-pagar.js';
import { EscenarioDeContrasenas } from './soporte/cuentas-por-pagar-contrasenas.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { consultar, haceDias } from './soporte/escenario-de-documentos.js';
import { operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';

const MOTIVO = 'Prueba de la apertura de Cuentas por pagar en dólares';
const entorno = usarEntornoApi();
let con: EscenarioDeContrasenas;

beforeAll(async () => {
  con = await EscenarioDeContrasenas.preparar(entorno, 'cxpmmapert', [...MODULOS_DE_CUENTAS_POR_PAGAR, 'multimoneda']);
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: con.escenario.cuenta.empresaId });
  const respuesta = await entorno.soporte.post('/api/tipos-de-cambio', {
    moneda: 'USD',
    fecha: haceDias(31),
    referencia: '7.5',
    motivo: MOTIVO,
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
});

afterAll(async () => {
  await consultar('delete from core.tipos_de_cambio where moneda = $1 and motivo = $2', ['USD', MOTIVO]);
});

describe('apertura con un saldo inicial en dólares', () => {
  it('Contabilidad recibe el saldo y las retenciones en quetzales, al tipo del corte', async () => {
    const creado = await con.propietario().post('/api/cuentas-por-pagar/saldos-iniciales', {
      proveedorId: con.escenario.proveedorId,
      tipo: 'factura',
      serie: 'APE',
      numero: '1',
      fechaEmision: haceDias(60),
      vencimiento: haceDias(20),
      total: '1000.00',
      retenciones: '100.00',
      retencionesPorPracticar: '100.00',
      saldoPendiente: '900.00',
      referencia: null,
      tieneActivoFijo: false,
      moneda: 'USD',
    });
    expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);

    const operador = await operadorDeLaCuenta(con.escenario.cuenta);
    const respuestas = await dependenciasCompartidas().unidadDeTrabajo.ejecutar(operador, () =>
      mediador.preguntarATodos(operador, 'contabilidad.saldos_de_auxiliares', {
        fecha: haceDias(31),
        proposito: 'apertura',
      }),
    );

    const cuentasPorPagar = respuestas.find(({ modulo }) => modulo === 'cuentas-por-pagar')!.respuesta;
    const monto = (rol: string) => cuentasPorPagar.lineas.find((linea) => linea.rol === rol)?.montoCentavos;
    expect(monto('proveedores')).toBe(-675_000);
    expect(monto('retenciones_de_apertura')).toBe(-75_000);
  });
});
